const assert = require("node:assert/strict");
const { test } = require("node:test");
const { getCorsOptions, getSocketOptions } = require("../src/config/network");
const CommunityRouteReport = require("../src/models/CommunityRouteReport");
const Hazard = require("../src/models/Hazard");
const SavedJourney = require("../src/models/SavedJourney");
const TransportRoute = require("../src/models/TransportRoute");
const User = require("../src/models/User");
const {
  isGeoJsonLineStringCoordinates,
  isGeoJsonPointCoordinates,
} = require("../src/utils/geo");
const createRateLimiter = require("../src/utils/rateLimiter");

function validPoint(longitude = 67, latitude = 24) {
  return { type: "Point", coordinates: [longitude, latitude] };
}

test("GeoJSON validators enforce longitude and latitude ranges", () => {
  assert.equal(isGeoJsonPointCoordinates([180, 90]), true);
  assert.equal(isGeoJsonPointCoordinates([-180, -90]), true);
  assert.equal(isGeoJsonPointCoordinates([180.01, 24]), false);
  assert.equal(isGeoJsonPointCoordinates([67, -90.01]), false);
  assert.equal(
    isGeoJsonLineStringCoordinates([
      [67, 24],
      [68, 25],
    ]),
    true,
  );
  assert.equal(
    isGeoJsonLineStringCoordinates([
      [67, 24],
      [68, 91],
    ]),
    false,
  );
});

test("Mongoose models reject out-of-range Points and route paths", async () => {
  const hazard = new Hazard({
    title: "Out of bounds",
    type: "jam",
    severity: "low",
    area: "Karachi",
    location: validPoint(181, 24),
  });
  const routeReport = new CommunityRouteReport({
    routeName: "Qingqi route",
    transportType: "qingqi",
    corridor: "A to B",
    stops: [
      { name: "A", location: validPoint() },
      { name: "B", location: validPoint(68, 25) },
    ],
    routePath: {
      type: "LineString",
      coordinates: [
        [67, 24],
        [68, -91],
      ],
    },
  });
  const transportRoute = new TransportRoute({
    name: "Bus route",
    transportType: "public_bus",
    corridor: "A to B",
    stops: [{ name: "A", location: validPoint(67, 91) }],
  });

  test("user JSON never exposes password hashes", () => {
    const user = new User({
      name: "Test Citizen",
      email: "citizen@example.com",
      passwordHash: "private-hash",
    });
    const publicUser = user.toJSON();

    assert.equal(publicUser.passwordHash, undefined);
  });

  test("saved journey model validates ownership and estimates", async () => {
    const journey = new SavedJourney({
      origin: "Saddar",
      destination: "NIPA",
      mode: "BRT",
      segments: ["Public Bus", "BRT"],
      estimatedDurationMinutes: 55,
      estimatedFarePKR: { min: 80, max: 250 },
    });

    await assert.rejects(journey.validate(), /user/);
    journey.user = "507f1f77bcf86cd799439011";
    journey.estimatedFarePKR.max = -1;
    await assert.rejects(journey.validate(), /estimatedFarePKR.max/);
  });

  await assert.rejects(hazard.validate(), /location.coordinates/);
  await assert.rejects(routeReport.validate(), /routePath.coordinates/);
  await assert.rejects(transportRoute.validate(), /stops.0.location.coordinates/);
});

test("Express and Socket.IO share the same CORS options", () => {
  const previousOrigins = process.env.CORS_ORIGIN;
  process.env.CORS_ORIGIN = "https://frontend.example, https://admin.example";

  try {
    const corsOptions = getCorsOptions();
    assert.deepEqual(getSocketOptions().cors, corsOptions);
    assert.deepEqual(corsOptions.origin, [
      "https://frontend.example",
      "https://admin.example",
    ]);
    assert.ok(corsOptions.allowedHeaders.includes("X-Client-Key"));
    assert.ok(corsOptions.allowedHeaders.includes("Authorization"));
    assert.ok(corsOptions.methods.includes("DELETE"));
  } finally {
    if (previousOrigins === undefined) {
      delete process.env.CORS_ORIGIN;
    } else {
      process.env.CORS_ORIGIN = previousOrigins;
    }
  }
});

test("CORS wildcard configuration remains a wildcard", () => {
  const previousOrigins = process.env.CORS_ORIGIN;
  process.env.CORS_ORIGIN = "*";
  try {
    assert.equal(getCorsOptions().origin, "*");
    assert.equal(getSocketOptions().cors.origin, "*");
  } finally {
    if (previousOrigins === undefined) {
      delete process.env.CORS_ORIGIN;
    } else {
      process.env.CORS_ORIGIN = previousOrigins;
    }
  }
});

test("rate limiter allows the configured number then returns 429", () => {
  const limiter = createRateLimiter({
    windowMs: 60_000,
    max: 2,
  });
  const createResponse = () => ({
    headers: {},
    statusCode: 200,
    body: null,
    set(name, value) {
      this.headers[name] = value;
      return this;
    },
    status(statusCode) {
      this.statusCode = statusCode;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  });
  let nextCalls = 0;
  const req = { ip: "127.0.0.1" };

  const first = createResponse();
  limiter(req, first, () => {
    nextCalls += 1;
  });
  const second = createResponse();
  limiter(req, second, () => {
    nextCalls += 1;
  });
  const blocked = createResponse();
  limiter(req, blocked, () => {
    nextCalls += 1;
  });

  assert.equal(nextCalls, 2);
  assert.equal(blocked.statusCode, 429);
  assert.equal(blocked.headers["Retry-After"], "60");
  assert.equal(blocked.body.success, false);
});
