const mongoose = require("mongoose");

const savedJourneySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    origin: { type: String, required: true, trim: true, maxlength: 100 },
    destination: { type: String, required: true, trim: true, maxlength: 100 },
    mode: { type: String, required: true, trim: true, maxlength: 100 },
    segments: {
      type: [{ type: String, trim: true, maxlength: 60 }],
      required: true,
    },
    estimatedDurationMinutes: { type: Number, min: 1, required: true },
    estimatedFarePKR: {
      min: { type: Number, min: 0, required: true },
      max: { type: Number, min: 0, required: true },
    },
    estimateQuality: {
      type: String,
      enum: ["prototype", "demo"],
      default: "prototype",
      required: true,
    },
  },
  { timestamps: true },
);

module.exports = mongoose.model("SavedJourney", savedJourneySchema);
