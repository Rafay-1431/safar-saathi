const express = require("express");
const mongoose = require("mongoose");
const { z } = require("zod");
const createRateLimiter = require("../utils/rateLimiter");
const CommunityRouteReport = require("../models/CommunityRouteReport");
const SavedJourney = require("../models/SavedJourney");
const Hazard = require("../models/Hazard");
const TransportRoute = require("../models/TransportRoute");
const { requireAuth } = require("../middleware/requireAuth");
const { asyncHandler, httpError } = require("../utils/asyncHandler");

const writeLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 60,
  message: "Too many route reports. Please try again in a minute.",
});
const journeyLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 60,
  message: "Too many journey plans. Please try again in a minute.",
});
const transportTypes = ["BRT", "public_bus", "qingqi"];
const trackingModes = ["REAL GPS", "SIMULATED GPS", "ESTIMATED"];
const verificationStatuses = [
  "community_submitted",
  "under_review",
  "community_verified",
];
const communityRouteFiltersSchema = z
  .object({
    status: z.enum(verificationStatuses).optional(),
    page: z.coerce.number().int().min(1).max(10000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(25),
  })
  .strict();

const pointSchema = z
  .object({
    type: z.literal("Point").default("Point"),
    coordinates: z.tuple([
      z.number().min(-180).max(180),
      z.number().min(-90).max(90),
    ]),
  })
  .strict();

const stopSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    location: pointSchema,
  })
  .strict();

const routeFiltersSchema = z
  .object({
    transportType: z.enum(transportTypes).optional(),
    trackingMode: z.enum(trackingModes).optional(),
    verificationStatus: z.enum(verificationStatuses).optional(),
    page: z.coerce.number().int().min(1).max(10000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(25),
  })
  .strict();

const coordinateSchema = z.tuple([
  z.number().min(-180).max(180),
  z.number().min(-90).max(90),
]);

const communityRouteSchema = z
  .object({
    routeName: z.string().trim().min(3).max(160),
    transportType: z.enum(transportTypes),
    corridor: z.string().trim().min(3).max(300),
    stops: z.array(stopSchema).min(2).max(100),
    routePath: z
      .object({
        type: z.literal("LineString"),
        coordinates: z.array(coordinateSchema).min(2).max(5000),
      })
      .strict()
      .optional(),
    trackingMode: z.enum(trackingModes).default("ESTIMATED"),
    description: z.string().trim().max(1000).optional().default(""),
  })
  .strict();

const journeyPlanSchema = z
  .object({
    origin: z.string().trim().min(2).max(100),
    destination: z.string().trim().min(2).max(100),
  })
  .strict();
const saveJourneySchema = z
  .object({
    origin: z.string().trim().min(2).max(100),
    destination: z.string().trim().min(2).max(100),
    mode: z.string().trim().min(2).max(100),
    segments: z.array(z.string().trim().min(1).max(60)).min(1).max(8),
    estimatedDurationMinutes: z.number().int().min(1).max(1440),
    estimatedFarePKR: z
      .object({
        min: z.number().min(0).max(1000000),
        max: z.number().min(0).max(1000000),
      })
      .strict()
      .refine((fare) => fare.max >= fare.min),
    estimateQuality: z.enum(["prototype", "demo"]).default("prototype"),
  })
  .strict();

const journeyModes = [
  {
    mode: "Car",
    segments: ["Car"],
    baseDurationMinutes: 35,
    estimatedFarePKR: { min: 500, max: 1200 },
    hazardFactor: 1,
  },
  {
    mode: "Rickshaw",
    segments: ["Rickshaw"],
    baseDurationMinutes: 40,
    estimatedFarePKR: { min: 400, max: 1000 },
    hazardFactor: 0.8,
  },
  {
    mode: "Public Bus/BRT",
    segments: ["Public Bus", "BRT"],
    baseDurationMinutes: 55,
    estimatedFarePKR: { min: 80, max: 250 },
    hazardFactor: 0.65,
  },
  {
    mode: "Qingqi + BRT",
    segments: ["Qingqi", "BRT"],
    baseDurationMinutes: 60,
    estimatedFarePKR: { min: 100, max: 300 },
    hazardFactor: 0.6,
  },
];

function createTransportRouter() {
  const router = express.Router();

  router.get(
    "/routes",
    asyncHandler(async (req, res) => {
      const parsedFilters = routeFiltersSchema.safeParse(req.query);
      if (!parsedFilters.success) {
        throw httpError(400, parsedFilters.error.issues[0].message);
      }

      const { page, limit, ...filters } = parsedFilters.data;
      const [routes, total] = await Promise.all([
        TransportRoute.find(filters)
          .sort({ createdAt: -1, _id: -1 })
          .skip((page - 1) * limit)
          .limit(limit),
        TransportRoute.countDocuments(filters),
      ]);
      res.json({
        success: true,
        data: routes,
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
    "/community-routes",
    asyncHandler(async (req, res) => {
      const parsedFilters = communityRouteFiltersSchema.safeParse(req.query);
      if (!parsedFilters.success) {
        throw httpError(400, parsedFilters.error.issues[0].message);
      }

      const { page, limit, ...filters } = parsedFilters.data;
      const [routes, total] = await Promise.all([
        CommunityRouteReport.find(filters)
          .select("-submittedBy")
          .sort({ createdAt: -1, _id: -1 })
          .skip((page - 1) * limit)
          .limit(limit),
        CommunityRouteReport.countDocuments(filters),
      ]);
      res.json({
        success: true,
        data: routes,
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
    "/saved-journeys",
    requireAuth,
    asyncHandler(async (req, res) => {
      const journeys = await SavedJourney.find({ user: req.auth.sub })
        .sort({ createdAt: -1, _id: -1 })
        .limit(100);
      res.json({ success: true, data: journeys });
    }),
  );

  router.post(
    "/saved-journeys",
    writeLimiter,
    requireAuth,
    asyncHandler(async (req, res) => {
      const parsed = saveJourneySchema.safeParse(req.body);
      if (!parsed.success) {
        throw httpError(400, parsed.error.issues[0].message);
      }
      const journey = await SavedJourney.create({
        ...parsed.data,
        user: req.auth.sub,
      });
      res.status(201).json({ success: true, data: journey });
    }),
  );

  router.delete(
    "/saved-journeys/:id",
    writeLimiter,
    requireAuth,
    asyncHandler(async (req, res) => {
      if (!mongoose.isValidObjectId(req.params.id)) {
        throw httpError(400, "A valid saved journey ID is required.");
      }
      const journey = await SavedJourney.findOneAndDelete({
        _id: req.params.id,
        user: req.auth.sub,
      });
      if (!journey) {
        throw httpError(404, "Saved journey not found.");
      }
      res.json({ success: true, data: { id: journey._id.toString() } });
    }),
  );

  router.post(
    "/community-routes",
    writeLimiter,
    requireAuth,
    asyncHandler(async (req, res) => {
      const parsedReport = communityRouteSchema.safeParse(req.body);
      if (!parsedReport.success) {
        throw httpError(400, parsedReport.error.issues[0].message);
      }

      const report = await CommunityRouteReport.create({
        ...parsedReport.data,
        trackingMode: "ESTIMATED",
        status: "community_submitted",
        submittedBy: req.auth.sub,
      });
      res.status(201).json({ success: true, data: report });
    }),
  );

  router.post(
    "/journey-plan",
    journeyLimiter,
    asyncHandler(async (req, res) => {
      const parsedJourney = journeyPlanSchema.safeParse(req.body);
      if (!parsedJourney.success) {
        throw httpError(400, parsedJourney.error.issues[0].message);
      }

      const activeHazardGroups = await Hazard.aggregate([
        { $match: { status: "active" } },
        { $group: { _id: "$severity", count: { $sum: 1 } } },
      ]);
      const activeHazardCount = activeHazardGroups.reduce(
        (total, group) => total + group.count,
        0,
      );
      const citywideHazardWeight = activeHazardGroups.reduce(
        (total, hazard) =>
          total +
          (hazard._id === "high"
            ? hazard.count * 15
            : hazard._id === "medium"
              ? hazard.count * 8
              : hazard.count * 4),
        0,
      );

      const options = journeyModes.map((journeyMode) => {
        const hazardDelayMinutes =
          Math.ceil(
            (citywideHazardWeight * journeyMode.hazardFactor) / 5,
          ) * 5;

        return {
          mode: journeyMode.mode,
          segments: journeyMode.segments,
          baseDurationMinutes: journeyMode.baseDurationMinutes,
          hazardDelayMinutes,
          estimatedDurationMinutes:
            journeyMode.baseDurationMinutes + hazardDelayMinutes,
          estimatedFarePKR: journeyMode.estimatedFarePKR,
          estimateLabel: "Prototype estimate; not live traffic or fare data.",
          hazardDelayLabel:
            "Citywide active-hazard proxy; hazards are not matched to this route.",
        };
      });

      res.json({
        success: true,
        data: {
          origin: parsedJourney.data.origin,
          destination: parsedJourney.data.destination,
          estimateQuality: "prototype",
          activeHazardCount,
          options,
        },
      });
    }),
  );

  return router;
}

module.exports = createTransportRouter;
