const mongoose = require("mongoose");

async function connectDB() {
  const mongoUri = process.env.MONGO_URI;

  if (!mongoUri) {
    throw new Error("MONGO_URI environment variable is required.");
  }

  return mongoose.connect(mongoUri);
}

module.exports = connectDB;
