const mongoose = require("mongoose");
const connectDB = require("../config/db");
const Hazard = require("../models/Hazard");
const TransportRoute = require("../models/TransportRoute");

const locations = {
  "Shahrah-e-Faisal": [67.0711, 24.8607],
  "University Road": [67.112, 24.927],
  "Teen Talwar": [67.0302, 24.8171],
  "Gulshan Chowrangi": [67.0858, 24.9235],
  NIPA: [67.0975, 24.9167],
  "Korangi Crossing": [67.129, 24.8124],
  Saddar: [67.0215, 24.8584],
  Clifton: [67.0306, 24.8138],
  "Tariq Road": [67.0625, 24.8735],
  "MA Jinnah Road": [67.011, 24.8615],
};

const demoHazards = [
  {
    title: "[DEMO] Water accumulation on Shahrah-e-Faisal",
    type: "flood",
    severity: "high",
    area: "Shahrah-e-Faisal",
    aiSummary: "Simulated water accumulation may disrupt traffic.",
    alternateAdvice:
      "Demo advice: check current road conditions before choosing an alternative.",
  },
  {
    title: "[DEMO] Slow traffic on University Road",
    type: "jam",
    severity: "medium",
    area: "University Road",
    aiSummary: "Simulated congestion is slowing traffic.",
    alternateAdvice:
      "Demo advice: compare nearby routes and verify conditions before travel.",
  },
  {
    title: "[DEMO] Temporary lane block near Teen Talwar",
    type: "block",
    severity: "medium",
    area: "Teen Talwar",
    aiSummary: "A simulated lane obstruction is affecting this corridor.",
    alternateAdvice:
      "Demo advice: allow extra time and check for updated reports.",
  },
  {
    title: "[DEMO] Traffic jam at Gulshan Chowrangi",
    type: "jam",
    severity: "high",
    area: "Gulshan Chowrangi",
    aiSummary: "Simulated congestion is affecting the chowrangi.",
    alternateAdvice:
      "Demo advice: consider another corridor if current information supports it.",
  },
  {
    title: "[DEMO] Minor accident near NIPA",
    type: "accident",
    severity: "low",
    area: "NIPA",
    aiSummary: "A simulated minor incident may cause a short delay.",
    alternateAdvice:
      "Demo advice: proceed carefully and check for fresh updates.",
  },
  {
    title: "[DEMO] Road block near Korangi Crossing",
    type: "block",
    severity: "high",
    area: "Korangi Crossing",
    aiSummary: "A simulated road closure is affecting the crossing.",
    alternateAdvice:
      "Demo advice: verify an alternate route before setting out.",
  },
  {
    title: "[DEMO] Congestion in Saddar",
    type: "jam",
    severity: "medium",
    area: "Saddar",
    aiSummary: "Simulated congestion is affecting central Saddar.",
    alternateAdvice:
      "Demo advice: check nearby corridors for a suitable alternative.",
  },
  {
    title: "[DEMO] Flooding near Clifton",
    type: "flood",
    severity: "medium",
    area: "Clifton",
    aiSummary: "Simulated water accumulation may slow local traffic.",
    alternateAdvice:
      "Demo advice: confirm current road conditions before travelling.",
  },
  {
    title: "[DEMO] Traffic jam on Tariq Road",
    type: "jam",
    severity: "low",
    area: "Tariq Road",
    aiSummary: "Simulated slow traffic is reported on Tariq Road.",
    alternateAdvice:
      "Demo advice: allow extra time and check for current updates.",
  },
  {
    title: "[DEMO] Lane obstruction on MA Jinnah Road",
    type: "block",
    severity: "medium",
    area: "MA Jinnah Road",
    aiSummary: "A simulated lane obstruction may cause a delay.",
    alternateAdvice:
      "Demo advice: verify local conditions before selecting a route.",
  },
].map((hazard) => ({
  ...hazard,
  location: { type: "Point", coordinates: locations[hazard.area] },
  status: "active",
  sourceType: "simulated",
  isAiClassified: false,
  confirmationsCount: 0,
  confirmedBy: [],
}));

function stop(name) {
  return {
    name,
    location: { type: "Point", coordinates: locations[name] },
  };
}

const demoRoutes = [
  {
    name: "[DEMO] BRT corridor: Saddar to NIPA",
    transportType: "BRT",
    corridor: "Saddar - Shahrah-e-Faisal - NIPA",
    stops: [stop("Saddar"), stop("Shahrah-e-Faisal"), stop("NIPA")],
  },
  {
    name: "[DEMO] Public bus corridor: Clifton to Gulshan",
    transportType: "public_bus",
    corridor: "Clifton - Teen Talwar - University Road - Gulshan Chowrangi",
    stops: [
      stop("Clifton"),
      stop("Teen Talwar"),
      stop("University Road"),
      stop("Gulshan Chowrangi"),
    ],
  },
  {
    name: "[DEMO] Qingqi corridor: Korangi to Shahrah-e-Faisal",
    transportType: "qingqi",
    corridor: "Korangi Crossing - Tariq Road - Shahrah-e-Faisal",
    stops: [
      stop("Korangi Crossing"),
      stop("Tariq Road"),
      stop("Shahrah-e-Faisal"),
    ],
  },
  {
    name: "[DEMO] Public bus corridor: MA Jinnah Road to Saddar",
    transportType: "public_bus",
    corridor: "MA Jinnah Road - Saddar - Teen Talwar",
    stops: [stop("MA Jinnah Road"), stop("Saddar"), stop("Teen Talwar")],
  },
  {
    name: "[DEMO] Qingqi corridor: NIPA to University Road",
    transportType: "qingqi",
    corridor: "NIPA - Gulshan Chowrangi - University Road",
    stops: [stop("NIPA"), stop("Gulshan Chowrangi"), stop("University Road")],
  },
].map((route) => ({
  ...route,
  verificationStatus: "under_review",
  trackingMode: "SIMULATED GPS",
  sourceType: "simulated",
  isDemo: true,
}));

async function upsertByField(model, documents, field) {
  if (documents.length === 0) {
    return;
  }

  await model.bulkWrite(
    documents.map((document) => ({
      updateOne: {
        filter: { [field]: document[field] },
        update: { $set: document },
        upsert: true,
      },
    })),
    { ordered: true },
  );
}

async function seedDemoData() {
  await upsertByField(Hazard, demoHazards, "title");
  await upsertByField(TransportRoute, demoRoutes, "name");
}

async function runSeed() {
  try {
    await connectDB();
    await seedDemoData();
    console.info(
      `Seeded ${demoHazards.length} clearly labeled demo hazards and ${demoRoutes.length} simulated routes.`,
    );
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  runSeed().catch((error) => {
    console.error("Demo seed failed:", error);
    process.exitCode = 1;
  });
}

module.exports = { seedDemoData };
