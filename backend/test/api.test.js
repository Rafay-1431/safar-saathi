const assert = require("node:assert/strict");
const { createServer } = require("node:http");
const { after, test } = require("node:test");
const createApp = require("../src/app");

process.env.GEMINI_API_KEY = "";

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
    headers: { "Content-Type": "application/json" },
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
      headers: { "Content-Type": "application/json" },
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

test("health reports MongoDB readiness with a service-unavailable status", async () => {
  await listening;
  const response = await fetch(`${baseUrl}/api/health`);
  const body = await response.json();

  assert.equal(response.status, 503);
  assert.equal(body.success, false);
  assert.equal(body.data.status, "unavailable");
  assert.equal(body.data.database, "disconnected");
});

test("community route submission validates Point and LineString coordinate ranges", async () => {
  await listening;
  const invalidPoint = await fetch(
    `${baseUrl}/api/transport/community-routes`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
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
      headers: { "Content-Type": "application/json" },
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
    fetch(`${baseUrl}/api/hazards/analytics?days=366`),
  ]);

  assert.deepEqual(
    responses.map((response) => response.status),
    [400, 400, 400],
  );
});
