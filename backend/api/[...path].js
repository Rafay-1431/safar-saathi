const mongoose = require("mongoose");
const connectDB = require("../src/config/db");
const createApp = require("../src/app");

const app = createApp();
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

module.exports = async function handler(req, res) {
  await ensureDatabaseConnection();
  return app(req, res);
};
