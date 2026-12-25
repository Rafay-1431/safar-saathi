const express = require("express");
const { createHash } = require("node:crypto");
const mongoose = require("mongoose");
const { z } = require("zod");
const Hazard = require("../models/Hazard");
const { requireAdmin, requireAuth } = require("../middleware/requireAuth");
const {
  classifyHazardTextWithMetadata,
  triageTextSchema,
} = require("../services/aiTriageService");
const { asyncHandler, httpError } = require("../utils/asyncHandler");
const createRateLimiter = require("../utils/rateLimiter");

const writeLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 60,
  message: "Too many report actions. Please try again in a minute.",
});
const triageLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 20,
  message: "Too many triage requests. Please try again in a minute.",
});
const MAX_CONFIRMATION_KEYS_PER_HAZARD = 1000;

const hazardTypes = ["flood", "jam", "block", "accident"];
const severities = ["low", "medium", "high"];
const statuses = ["active", "resolved", "expired"];

const pointSchema = z
  .object({
    type: z.literal("Point").default("Point"),
    coordinates: z.tuple([
      z.number().min(-180).max(180),
      z.number().min(-90).max(90),
    ]),
  })
  .strict();

const createHazardSchema = z
  .object({
    title: z.string().trim().min(3).max(160),
    description: z.string().trim().max(1000).optional().default(""),
    type: z.enum(hazardTypes),
    severity: z.enum(severities),
    area: z.string().trim().min(1).max(100),
    location: pointSchema,
    aiSummary: z.string().trim().max(500).optional().default(""),
    alternateAdvice: z.string().trim().max(500).optional().default(""),
    // Accepted for older clients, but classification remains server-owned.
    isAiClassified: z.boolean().optional().default(false),
  })
  .strict();

const filtersSchema = z
  .object({
    type: z.enum(hazardTypes).optional(),
    severity: z.enum(severities).optional(),
    status: z.enum(statuses).optional(),
    page: z.coerce.number().int().min(1).max(10000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(25),
  })
  .strict();

const analyticsQuerySchema = z
  .object({
    days: z.coerce.number().int().min(1).max(365).default(30),
  })
  .strict();

const idSchema = z.string().refine((value) => mongoose.isValidObjectId(value), {
  message: "A valid hazard ID is required.",
});

const simulationHazards = [
  {
    title: "[SIMULATION] Water accumulation on Shahrah-e-Faisal",
    type: "flood",
    severity: "high",
    area: "Shahrah-e-Faisal",
    coordinates: [67.0711, 24.8607],
    aiSummary: "Simulated rush-hour water accumulation may disrupt traffic.",
    alternateAdvice: "Simulation only: verify real road conditions before rerouting.",
  },
  {
    title: "[SIMULATION] Traffic jam on University Road",
    type: "jam",
    severity: "high",
    area: "University Road",
    coordinates: [67.112, 24.927],
    aiSummary: "Simulated rush-hour congestion is slowing traffic.",
    alternateAdvice: "Simulation only: compare routes using current information.",
  },
  {
    title: "[SIMULATION] Minor accident near Teen Talwar",
    type: "accident",
    severity: "medium",
    area: "Teen Talwar",
    coordinates: [67.0302, 24.8171],
    aiSummary: "A simulated incident may cause a short delay.",
    alternateAdvice: "Simulation only: check for current updates before travelling.",
  },
  {
    title: "[SIMULATION] Lane block near NIPA",
    type: "block",
    severity: "medium",
    area: "NIPA",
    coordinates: [67.0975, 24.9167],
    aiSummary: "A simulated lane obstruction is affecting this corridor.",
    alternateAdvice: "Simulation only: verify road access before choosing an alternative.",
  },
  {
    title: "[SIMULATION] Congestion near Korangi Crossing",
    type: "jam",
    severity: "high",
    area: "Korangi Crossing",
    coordinates: [67.129, 24.8124],
    aiSummary: "Simulated rush-hour congestion is affecting the crossing.",
    alternateAdvice: "Simulation only: allow extra time and confirm local conditions.",
  },
  {
    title: "[SIMULATION] Slow traffic on Tariq Road",
    type: "jam",
    severity: "low",
    area: "Tariq Road",
    coordinates: [67.0625, 24.8735],
    aiSummary: "Simulated slow traffic is reported on Tariq Road.",
    alternateAdvice: "Simulation only: check for fresher reports before travelling.",
  },
];

const simulationDelayMs = 500;
const wait = (milliseconds) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

function createHazardsRouter() {
  const router = express.Router();
  let simulationRunning = false;

  router.get(
    "/",
    asyncHandler(async (req, res) => {
      const parsedFilters = filtersSchema.safeParse(req.query);
      if (!parsedFilters.success) {
        throw httpError(400, parsedFilters.error.issues[0].message);
      }

      const { page, limit, ...filters } = parsedFilters.data;
      const skip = (page - 1) * limit;
      const [hazards, total] = await Promise.all([
        Hazard.find(filters)
          .select("-confirmationClientKeys")
          .sort({ createdAt: -1, _id: -1 })
          .skip(skip)
          .limit(limit),
        Hazard.countDocuments(filters),
      ]);

      res.json({
        success: true,
        data: hazards,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit),
        },
      });
    }),
  );

  router.get(
    "/analytics",
    asyncHandler(async (req, res) => {
      const parsedQuery = analyticsQuerySchema.safeParse(req.query);
      if (!parsedQuery.success) {
        throw httpError(400, parsedQuery.error.issues[0].message);
      }

      const { days } = parsedQuery.data;
      const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
      const today = new Date();
      today.setUTCHours(0, 0, 0, 0);
      const [result] = await Hazard.aggregate([
        { $match: { createdAt: { $gte: since } } },
        {
          $facet: {
            totals: [
              {
                $group: {
                  _id: null,
                  total: { $sum: 1 },
                  active: {
                    $sum: { $cond: [{ $eq: ["$status", "active"] }, 1, 0] },
                  },
                  highSeverity: {
                    $sum: {
                      $cond: [
                        {
                          $and: [
                            { $eq: ["$status", "active"] },
                            { $eq: ["$severity", "high"] },
                          ],
                        },
                        1,
                        0,
                      ],
                    },
                  },
                  resolved: {
                    $sum: { $cond: [{ $eq: ["$status", "resolved"] }, 1, 0] },
                  },
                },
              },
            ],
            byType: [
              { $group: { _id: "$type", count: { $sum: 1 } } },
              { $sort: { _id: 1 } },
            ],
            bySeverity: [
              { $group: { _id: "$severity", count: { $sum: 1 } } },
              { $sort: { _id: 1 } },
            ],
            byArea: [
              { $group: { _id: "$area", count: { $sum: 1 } } },
              { $sort: { count: -1, _id: 1 } },
              { $limit: 10 },
            ],
            dailyTrend: [
              {
                $group: {
                  _id: {
                    $dateToString: { format: "%Y-%m-%d", date: "$createdAt" },
                  },
                  reports: { $sum: 1 },
                  resolved: {
                    $sum: { $cond: [{ $eq: ["$status", "resolved"] }, 1, 0] },
                  },
                },
              },
              { $sort: { _id: 1 } },
            ],
            todayReports: [
              { $match: { createdAt: { $gte: today } } },
              { $count: "count" },
            ],
          },
        },
      ]);
      const totals = result.totals[0] || {};

      res.json({
        success: true,
        data: {
          total: totals.total || 0,
          active: totals.active || 0,
          highSeverity: totals.highSeverity || 0,
          resolved: totals.resolved || 0,
          byType: result.byType,
          bySeverity: result.bySeverity,
          byArea: result.byArea,
          dailyTrend: result.dailyTrend,
          todayReports: result.todayReports[0]?.count || 0,
          windowDays: days,
        },
      });
    }),
  );

  router.post(
    "/triage",
    triageLimiter,
    asyncHandler(async (req, res) => {
      const parsedText = triageTextSchema.safeParse(req.body?.text);
      if (!parsedText.success) {
        throw httpError(400, "text must contain between 3 and 1000 characters.");
      }

      const triage = await classifyHazardTextWithMetadata(parsedText.data);
      res.json({
        success: true,
        data: {
          ...triage.classification,
          isAiClassified: triage.isAiClassified,
        },
      });
    }),
  );

  router.post(
    "/",
    writeLimiter,
    requireAuth,
    asyncHandler(async (req, res) => {
      const parsedHazard = createHazardSchema.safeParse(req.body);
      if (!parsedHazard.success) {
        throw httpError(400, parsedHazard.error.issues[0].message);
      }

      const hazard = await Hazard.create({
        ...parsedHazard.data,
        isAiClassified: false,
        status: "active",
        sourceType: "community",
        reportedBy: req.auth.sub,
      });
      const io = req.app.get("io");
      if (io) {
        io.emit("hazard:created", hazard);
      }

      res.status(201).json({ success: true, data: hazard });
    }),
  );

  router.patch(
    "/:id/confirm",
    writeLimiter,
    requireAuth,
    asyncHandler(async (req, res) => {
      const parsedId = idSchema.safeParse(req.params.id);
      const parsedKey = z.string().trim().min(8).max(128).safeParse(
        req.auth.sub,
      );

      if (!parsedId.success) {
        throw httpError(400, parsedId.error.issues[0].message);
      }
      if (!parsedKey.success) {
        throw httpError(400, "A clientKey of 8 to 128 characters is required.");
      }

      const hazardId = parsedId.data;
      const rawClientKey = parsedKey.data;
      const clientKey = createHash("sha256")
        .update(rawClientKey)
        .digest("hex");
      const updated = await Hazard.findOneAndUpdate(
        {
          _id: hazardId,
          status: "active",
          confirmationClientKeys: { $nin: [clientKey, rawClientKey] },
          $expr: {
            $lt: [
              {
                $size: {
                  $ifNull: ["$confirmationClientKeys", []],
                },
              },
              MAX_CONFIRMATION_KEYS_PER_HAZARD,
            ],
          },
        },
        {
          $addToSet: { confirmationClientKeys: clientKey },
          $inc: { confirmationsCount: 1 },
        },
        { new: true, runValidators: true },
      ).select("-confirmationClientKeys");

      if (updated) {
        const io = req.app.get("io");
        if (io) {
          io.emit("hazard:updated", updated);
        }
        res.json({
          success: true,
          data: { hazard: updated, alreadyConfirmed: false },
        });
        return;
      }

      const existing = await Hazard.findById(hazardId).select(
        "+confirmationClientKeys",
      );
      if (!existing) {
        throw httpError(404, "Hazard not found.");
      }
      if (existing.status !== "active") {
        throw httpError(409, "Only active hazards can be confirmed.");
      }

      const alreadyConfirmed =
        existing.confirmationClientKeys.includes(clientKey) ||
        existing.confirmationClientKeys.includes(rawClientKey);
      if (!alreadyConfirmed) {
        if (
          existing.confirmationClientKeys.length >=
          MAX_CONFIRMATION_KEYS_PER_HAZARD
        ) {
          throw httpError(
            409,
            "This hazard has reached its confirmation limit.",
          );
        }
        throw httpError(409, "The hazard could not be confirmed.");
      }

      res.json({
        success: true,
        data: {
          hazard: existing.toJSON(),
          alreadyConfirmed: true,
        },
      });
    }),
  );

  router.patch(
    "/:id/resolve",
    writeLimiter,
    requireAuth,
    requireAdmin,
    asyncHandler(async (req, res) => {
      const parsedId = idSchema.safeParse(req.params.id);
      if (!parsedId.success) {
        throw httpError(400, parsedId.error.issues[0].message);
      }

      const hazard = await Hazard.findByIdAndUpdate(
        parsedId.data,
        { $set: { status: "resolved" } },
        { new: true, runValidators: true },
      ).select("-confirmationClientKeys");

      if (!hazard) {
        throw httpError(404, "Hazard not found.");
      }

      const io = req.app.get("io");
      if (io) {
        io.emit("hazard:updated", hazard);
      }
      res.json({ success: true, data: hazard });
    }),
  );

  router.post(
    "/simulation/start",
    writeLimiter,
    requireAuth,
    asyncHandler(async (req, res) => {
      if (simulationRunning) {
        throw httpError(409, "A rush-hour simulation is already running.");
      }

      simulationRunning = true;
      const io = req.app.get("io");
      const emitted = [];

      try {
        if (io) {
          io.emit("simulation:started", {
            label: "DEMO SIMULATION",
            hazardCount: simulationHazards.length,
          });
        }

        for (const [index, demoHazard] of simulationHazards.entries()) {
          const hazard = await Hazard.findOneAndUpdate(
            {
              title: demoHazard.title,
              sourceType: "simulated",
            },
            {
              $set: {
                title: demoHazard.title,
                type: demoHazard.type,
                severity: demoHazard.severity,
                area: demoHazard.area,
                location: {
                  type: "Point",
                  coordinates: demoHazard.coordinates,
                },
                aiSummary: demoHazard.aiSummary,
                alternateAdvice: demoHazard.alternateAdvice,
                status: "active",
                sourceType: "simulated",
                isAiClassified: false,
                confirmationsCount: 0,
                confirmedBy: [],
                confirmationClientKeys: [],
              },
            },
            {
              new: true,
              upsert: true,
              runValidators: true,
              setDefaultsOnInsert: true,
            },
          ).select("-confirmationClientKeys");

          emitted.push(hazard);
          if (io) {
            io.emit("simulation:hazard", {
              sequence: index + 1,
              total: simulationHazards.length,
              hazard,
            });
            io.emit("hazard:created", hazard);
          }

          if (index < simulationHazards.length - 1) {
            await wait(simulationDelayMs);
          }
        }

        if (io) {
          io.emit("simulation:completed", {
            label: "DEMO SIMULATION",
            hazardCount: emitted.length,
          });
        }

        res.status(201).json({
          success: true,
          data: { label: "DEMO SIMULATION", hazards: emitted },
        });
      } finally {
        simulationRunning = false;
      }
    }),
  );

  router.post(
    "/simulation/reset",
    writeLimiter,
    requireAuth,
    asyncHandler(async (req, res) => {
      if (simulationRunning) {
        throw httpError(409, "Wait for the rush-hour simulation to finish.");
      }

      const result = await Hazard.deleteMany({
        sourceType: "simulated",
        title: { $in: simulationHazards.map(({ title }) => title) },
      });
      const data = { deletedCount: result.deletedCount };
      const io = req.app.get("io");
      if (io) {
        io.emit("simulation:reset", data);
      }

      res.json({ success: true, data });
    }),
  );

  return router;
}

module.exports = createHazardsRouter;
