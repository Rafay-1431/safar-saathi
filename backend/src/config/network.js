function getAllowedOrigins() {
  const configuredOrigins = process.env.CORS_ORIGIN;
  if (!configuredOrigins) {
    return "*";
  }

  const origins = configuredOrigins
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  return origins.includes("*") ? "*" : origins;
}

function getCorsOptions() {
  return {
    origin: getAllowedOrigins(),
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Authorization", "Content-Type", "X-Client-Key"],
    optionsSuccessStatus: 204,
  };
}

function getSocketOptions() {
  return { cors: getCorsOptions() };
}

module.exports = { getCorsOptions, getSocketOptions };
