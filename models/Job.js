const mongoose = require("mongoose");

const jobSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    department: { type: String, required: true, trim: true },
    location: { type: String, required: true, trim: true },
    workMode: {
      type: String,
      enum: ["On-site", "Hybrid", "Remote"],
      default: "On-site"
    },
    summary: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: "" },
    badge: {
      label: { type: String, trim: true, default: "" },
      tone: {
        type: String,
        enum: ["neutral", "success", "warning", "info"],
        default: "neutral"
      }
    },
    status: {
      type: String,
      enum: ["open", "closed", "archived"],
      default: "open"
    },
    featured: { type: Boolean, default: false }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Job", jobSchema);
