const assert = require("node:assert/strict");
const { createServer } = require("node:http");
const { after, test } = require("node:test");
const jwt = require("jsonwebtoken");
const createApp = require("../src/app");

process.env.GEMINI_API_KEY = "";
process.env.JWT_SECRET = "test-jwt-secret-with-at-least-32-characters";
const authToken = jwt.sign(
  { sub: "507f1f77bcf86cd799439011", role: "citizen" },
  process.env.JWT_SECRET,
  { issuer: "safar-saathi" },
);
const authHeaders = {
  "Content-Type": "application/json",
  Authorization: `Bearer ${authToken}`,
};

const server = createServer(createApp());
let baseUrl;

const listening = new Promise((resolve, reject) => {
  server.once("error", reject);
  server.listen(0, () => {
    baseUrl = `http://127.0.0.1:${server.address().port}`;
    resolve();
  });
});

after(async () => {
  await listening;
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

test("triage endpoint returns deterministic classification without a Gemini key", async () => {
  await listening;
  const response = await fetch(`${baseUrl}/api/hazards/triage`, {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify({
      text: "University Road pe paani khara hai, traffic bilkul ruka hua hai.",
    }),
  });
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.data.type, "flood");
  assert.equal(body.data.area, "University Road");
  assert.equal(body.data.isAiClassified, false);
});

test("API rejects invalid filters and incomplete community route submissions", async () => {
  await listening;
  const invalidFilter = await fetch(
    `${baseUrl}/api/hazards?type=not-a-hazard`,
  );
  const invalidRoute = await fetch(
    `${baseUrl}/api/transport/community-routes`,
    {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        routeName: "Incomplete Qingqi route",
        transportType: "qingqi",
        corridor: "A to B",
        stops: [],
      }),
    },
  );

  assert.equal(invalidFilter.status, 400);
  assert.equal(invalidRoute.status, 400);
  assert.equal((await invalidFilter.json()).success, false);
  assert.equal((await invalidRoute.json()).success, false);
});

test("authenticated writes reject requests without a bearer token", async () => {
  await listening;
  const responses = await Promise.all([
    fetch(`${baseUrl}/api/hazards`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    }),
    fetch(`${baseUrl}/api/transport/community-routes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    }),
  ]);

  assert.deepEqual(responses.map((response) => response.status), [401, 401]);
});

test("private account and saved-journey routes require authentication", async () => {
  await listening;
  const responses = await Promise.all([
    fetch(`${baseUrl}/api/auth/me`),
    fetch(`${baseUrl}/api/transport/saved-journeys`),
  ]);

  assert.deepEqual(responses.map((response) => response.status), [401, 401]);
});

test("saved journey input is validated before persistence", async () => {
  await listening;
  const response = await fetch(`${baseUrl}/api/transport/saved-journeys`, {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify({ origin: "A", destination: "B" }),
  });

  assert.equal(response.status, 400);
  assert.equal((await response.json()).success, false);
});

test("authentication rejects invalid account payloads without database access", async () => {
  await listening;
  const response = await fetch(`${baseUrl}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "A", email: "not-an-email", password: "short" }),
  });

  assert.equal(response.status, 400);
  assert.equal((await response.json()).success, false);
});

test("health reports MongoDB readiness with a service-unavailable status", async () => {
  await listening;
  const response = await fetch(`${baseUrl}/api/health`);
  const body = await response.json();

  assert.equal(response.status, 503);
  assert.equal(body.success, false);
  assert.equal(body.data.status, "unavailable");
  assert.equal(body.data.database, "disconnected");
});

test("request initialization failures retain CORS response headers", async () => {
  const origin = "https://safar-saathi-frontend.vercel.app";
  const previousCorsOrigin = process.env.CORS_ORIGIN;
  process.env.CORS_ORIGIN = origin;
  const initializationError = new Error("Database connection failed.");
  initializationError.name = "MongooseServerSelectionError";
  const initializationServer = createServer(
    createApp(null, async () => {
      throw initializationError;
    }),
  );
  const initializationUrl = await new Promise((resolve, reject) => {
    initializationServer.once("error", reject);
    initializationServer.listen(0, () => {
      resolve(`http://127.0.0.1:${initializationServer.address().port}`);
    });
  });

  try {
    const response = await fetch(`${initializationUrl}/api/auth/register`, {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });

    assert.equal(response.status, 503);
    assert.equal(response.headers.get("access-control-allow-origin"), origin);
    assert.match((await response.json()).error, /MongoDB Atlas network access/);
  } finally {
    await new Promise((resolve, reject) => {
      initializationServer.close((error) => (error ? reject(error) : resolve()));
    });
    if (previousCorsOrigin === undefined) {
      delete process.env.CORS_ORIGIN;
    } else {
      process.env.CORS_ORIGIN = previousCorsOrigin;
    }
  }
});

test("community route submission validates Point and LineString coordinate ranges", async () => {
  await listening;
  const invalidPoint = await fetch(
    `${baseUrl}/api/transport/community-routes`,
    {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        routeName: "Qingqi corridor",
        transportType: "qingqi",
        corridor: "A to B",
        stops: [
          {
            name: "A",
            location: { type: "Point", coordinates: [67, 91] },
          },
          {
            name: "B",
            location: { type: "Point", coordinates: [68, 24] },
          },
        ],
      }),
    },
  );
  const invalidLine = await fetch(
    `${baseUrl}/api/transport/community-routes`,
    {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        routeName: "Qingqi corridor",
        transportType: "qingqi",
        corridor: "A to B",
        stops: [
          {
            name: "A",
            location: { type: "Point", coordinates: [67, 24] },
          },
          {
            name: "B",
            location: { type: "Point", coordinates: [68, 25] },
          },
        ],
        routePath: {
          type: "LineString",
          coordinates: [
            [67, 24],
            [68, 91],
          ],
        },
      }),
    },
  );

  assert.equal(invalidPoint.status, 400);
  assert.equal(invalidLine.status, 400);
});

test("list and analytics query limits reject values above the configured cap", async () => {
  await listening;
  const responses = await Promise.all([
    fetch(`${baseUrl}/api/hazards?limit=101`),
    fetch(`${baseUrl}/api/transport/routes?limit=101`),
    fetch(`${baseUrl}/api/transport/community-routes?limit=101`),
    fetch(`${baseUrl}/api/hazards/analytics?days=366`),
  ]);

  assert.deepEqual(
    responses.map((response) => response.status),
    [400, 400, 400, 400],
  );
});
