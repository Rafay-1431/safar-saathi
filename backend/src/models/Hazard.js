const mongoose = require("mongoose");
const { isGeoJsonPointCoordinates } = require("../utils/geo");

const pointSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ["Point"],
      default: "Point",
      required: true,
    },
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

const hazardSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true, maxlength: 1000, default: "" },
    type: {
      type: String,
      enum: ["flood", "jam", "block", "accident"],
      required: true,
    },
    severity: {
      type: String,
      enum: ["low", "medium", "high"],
      required: true,
    },
    area: { type: String, required: true, trim: true },
    location: { type: pointSchema, required: true },
    aiSummary: { type: String, trim: true, default: "" },
    alternateAdvice: { type: String, trim: true, default: "" },
    status: {
      type: String,
      enum: ["active", "resolved", "expired"],
      default: "active",
      required: true,
    },
    sourceType: {
      type: String,
      enum: ["community", "simulated"],
      default: "community",
      required: true,
    },
    isAiClassified: { type: Boolean, default: false },
    confirmationsCount: { type: Number, min: 0, default: 0 },
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    confirmedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    confirmationClientKeys: {
      type: [String],
      default: [],
      validate: {
        validator: (keys) => keys.length <= 1000,
        message: "A hazard cannot retain more than 1000 confirmation keys.",
      },
      select: false,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_document, result) {
        delete result.confirmationClientKeys;
        return result;
      },
    },
  },
);

hazardSchema.index({ location: "2dsphere" });
hazardSchema.index({ createdAt: -1, _id: -1 });

module.exports = mongoose.model("Hazard", hazardSchema);
