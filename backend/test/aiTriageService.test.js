const assert = require("node:assert/strict");
const { after, test } = require("node:test");
const {
  classifyHazardText,
  classifyHazardTextWithMetadata,
} = require("../src/services/aiTriageService");

const originalGeminiApiKey = process.env.GEMINI_API_KEY;
process.env.GEMINI_API_KEY = "";

after(() => {
  if (originalGeminiApiKey === undefined) {
    delete process.env.GEMINI_API_KEY;
  } else {
    process.env.GEMINI_API_KEY = originalGeminiApiKey;
  }
});

test("classifies a Roman Urdu flood report and preserves an explicit area", async () => {
  const result = await classifyHazardText(
    "University Road pe paani khara hai, traffic bilkul ruka hua hai.",
  );

  assert.deepEqual(result, {
    type: "flood",
    severity: "high",
    area: "University Road",
    summary: "The report describes possible water accumulation.",
    alternateAdvice:
      "Check current road information before travelling or choosing an alternative.",
  });
});

test("does not invent an area when the report has no location", async () => {
  const result = await classifyHazardText("A road is blocked after a crash.");

  assert.equal(result.area, "Unspecified");
  assert.equal(Object.hasOwn(result, "location"), false);
});

test("does not accept a Gemini-invented area that is absent from the report", async () => {
  const originalFetch = global.fetch;
  process.env.GEMINI_API_KEY = "test-key";
  global.fetch = async () =>
    new Response(
      JSON.stringify({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    type: "flood",
                    severity: "medium",
                    area: "Gulshan Chowrangi",
                    summary: "Water is accumulating.",
                    alternateAdvice: "Check current road information.",
                  }),
                },
              ],
            },
          },
        ],
      }),
      { status: 200 },
    );

  try {
    const result = await classifyHazardTextWithMetadata(
      "Water is collecting on the road.",
    );
    assert.equal(result.classification.area, "Unspecified");
    assert.equal(result.isAiClassified, true);
  } finally {
    global.fetch = originalFetch;
    process.env.GEMINI_API_KEY = "";
  }
});

test("falls back deterministically when the Gemini request fails", async () => {
  const originalFetch = global.fetch;
  const originalWarn = console.warn;
  process.env.GEMINI_API_KEY = "test-key";
  global.fetch = async () => {
    throw new Error("Provider unavailable.");
  };
  console.warn = () => {};

  try {
    const result = await classifyHazardTextWithMetadata(
      "Traffic jam on University Road.",
    );
    assert.equal(result.classification.type, "jam");
    assert.equal(result.classification.area, "University Road");
    assert.equal(result.isAiClassified, false);
  } finally {
    global.fetch = originalFetch;
    console.warn = originalWarn;
    process.env.GEMINI_API_KEY = "";
  }
});
