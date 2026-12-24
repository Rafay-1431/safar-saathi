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

const communityRouteReportSchema = new mongoose.Schema(
  {
    routeName: { type: String, required: true, trim: true },
    transportType: {
      type: String,
      enum: ["BRT", "public_bus", "qingqi"],
      required: true,
    },
    corridor: { type: String, required: true, trim: true },
    stops: { type: [stopSchema], default: [] },
    routePath: { type: lineStringSchema, default: undefined },
    status: {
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
    description: { type: String, trim: true, default: "" },
    submittedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true },
);

module.exports = mongoose.model(
  "CommunityRouteReport",
  communityRouteReportSchema,
);
