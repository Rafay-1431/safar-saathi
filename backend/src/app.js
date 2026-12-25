const cors = require("cors");
const express = require("express");
const mongoose = require("mongoose");
const { getCorsOptions } = require("./config/network");
const createAuthRouter = require("./routes/auth");
const createHazardsRouter = require("./routes/hazards");
const createTransportRouter = require("./routes/transport");

function createApp(io = null, initializeRequest = null) {
  const app = express();
  app.set("io", io);
  app.use(cors(getCorsOptions()));
  app.use(express.json({ limit: "32kb" }));

  if (initializeRequest) {
    app.use((req, _res, next) => {
      Promise.resolve()
        .then(() => initializeRequest(req))
        .then(() => next(), next);
    });
  }

  app.get("/api/health", (_req, res) => {
    const databaseReady = mongoose.connection.readyState === 1;
    const status = databaseReady ? 200 : 503;
    res.status(status).json({
      success: databaseReady,
      data: {
        status: databaseReady ? "ok" : "unavailable",
        database: databaseReady ? "connected" : "disconnected",
      },
    });
  });
  app.use("/api/auth", createAuthRouter);
  app.use("/api/hazards", createHazardsRouter());
  app.use("/api/transport", createTransportRouter());

  app.use((_req, res) => {
    res.status(404).json({ success: false, error: "Route not found." });
  });

  app.use((error, _req, res, _next) => {
    if (error instanceof SyntaxError && error.status === 400 && "body" in error) {
      res.status(400).json({ success: false, error: "Request body must be valid JSON." });
      return;
    }

    if (error.type === "entity.too.large") {
      res.status(413).json({ success: false, error: "Request body exceeds 32 KB." });
      return;
    }

    if (error.name === "MongooseServerSelectionError") {
      console.error("MongoDB connection unavailable:", error);
      res.status(503).json({
        success: false,
        error: "Database unavailable. Check MongoDB Atlas network access for this deployment.",
      });
      return;
    }

    if (error.name === "ZodError") {
      res.status(400).json({
        success: false,
        error: error.issues[0]?.message || "Request validation failed.",
      });
      return;
    }

    if (error.name === "ValidationError" || error.name === "CastError") {
      res.status(400).json({ success: false, error: error.message });
      return;
    }

    if (error.code === 11000) {
      res.status(409).json({ success: false, error: "A duplicate record exists." });
      return;
    }

    const statusCode = Number.isInteger(error.statusCode)
      ? error.statusCode
      : 500;
    if (statusCode >= 500) {
      console.error("Unhandled API error:", error);
    }
    res.status(statusCode).json({
      success: false,
      error:
        statusCode >= 500 ? "An unexpected server error occurred." : error.message,
    });
  });

  return app;
}

module.exports = createApp;
