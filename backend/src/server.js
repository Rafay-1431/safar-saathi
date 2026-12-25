require("dotenv").config();

const { createServer } = require("node:http");
const { Server } = require("socket.io");
const mongoose = require("mongoose");
const connectDB = require("./config/db");
const { getSocketOptions } = require("./config/network");
const { getJwtSecret } = require("./middleware/requireAuth");
const createApp = require("./app");

let connectionPromise;

async function ensureDatabaseConnection() {
  if (mongoose.connection.readyState === 1) {
    return;
  }

  if (!connectionPromise) {
    connectionPromise = connectDB().catch((error) => {
      connectionPromise = undefined;
      throw error;
    });
  }

  await connectionPromise;
}

const app = createApp(
  null,
  process.env.VERCEL ? ensureDatabaseConnection : null,
);

async function startServer() {
  getJwtSecret();
  await ensureDatabaseConnection();

  const httpServer = createServer(app);
  const io = new Server(httpServer, getSocketOptions());
  app.set("io", io);

  const port = Number(process.env.PORT) || 3000;
  await new Promise((resolve, reject) => {
    httpServer.once("error", reject);
    httpServer.listen(port, resolve);
  });
  console.info(`Safar Saathi API listening on port ${port}.`);

  let shuttingDown = false;
  const shutdown = async () => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;
    await new Promise((resolve) => io.close(resolve));
    await mongoose.disconnect();
  };

  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.once(signal, () => {
      shutdown().then(
        () => {
          process.exitCode = 0;
        },
        (error) => {
          console.error("Graceful shutdown failed:", error);
          process.exitCode = 1;
        },
      );
    });
  }
}

if (require.main === module && !process.env.VERCEL) {
  startServer().catch((error) => {
    console.error("Server startup failed:", error);
    process.exitCode = 1;
  });
}

module.exports = app;
module.exports.startServer = startServer;
