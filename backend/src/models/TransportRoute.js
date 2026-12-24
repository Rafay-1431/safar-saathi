const mongoose = require("mongoose");
const {
  isGeoJsonLineStringCoordinates,
  isGeoJsonPointCoordinates,
} = require("../utils/geo");

const pointSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ["Point"], default: "Point", required: true },
    coordinates: {
      type: [Number],
      required: true,
      validate: {
        validator: isGeoJsonPointCoordinates,
        message:
          "A GeoJSON Point requires valid [longitude, latitude] coordinates.",
      },
    },
  },
  { _id: false },
);

const stopSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    location: { type: pointSchema, required: true },
  },
  { _id: false },
);

const lineStringSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ["LineString"],
      default: "LineString",
      required: true,
    },
    coordinates: {
      type: [[Number]],
      required: true,
      validate: {
        validator: (coordinates) =>
          coordinates.length <= 5000 &&
          isGeoJsonLineStringCoordinates(coordinates),
        message:
          "A GeoJSON LineString requires 2 to 5000 valid [longitude, latitude] points.",
      },
    },
  },
  { _id: false },
);

const transportRouteSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    transportType: {
      type: String,
      enum: ["BRT", "public_bus", "qingqi"],
      required: true,
    },
    corridor: { type: String, required: true, trim: true },
    stops: { type: [stopSchema], default: [] },
    routePath: { type: lineStringSchema, default: undefined },
    verificationStatus: {
      type: String,
      enum: [
        "community_submitted",
        "under_review",
        "community_verified",
      ],
      default: "community_submitted",
      required: true,
    },
    trackingMode: {
      type: String,
      enum: ["REAL GPS", "SIMULATED GPS", "ESTIMATED"],
      default: "ESTIMATED",
      required: true,
    },
    sourceType: {
      type: String,
      enum: ["community", "simulated"],
      default: "community",
      required: true,
    },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true },
);

transportRouteSchema.index({ createdAt: -1, _id: -1 });

module.exports = mongoose.model("TransportRoute", transportRouteSchema);
