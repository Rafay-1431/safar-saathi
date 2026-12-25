const jwt = require("jsonwebtoken");
const { httpError } = require("../utils/asyncHandler");

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("JWT_SECRET must contain at least 32 characters.");
  }
  return secret;
}

function signAuthToken(user) {
  return jwt.sign(
    { sub: user._id.toString(), role: user.role },
    getJwtSecret(),
    { expiresIn: "7d", issuer: "safar-saathi" },
  );
}

function requireAuth(req, _res, next) {
  const authorization = req.get("authorization") || "";
  const match = authorization.match(/^Bearer ([^\s]+)$/i);
  if (!match) {
    next(httpError(401, "Sign in to continue."));
    return;
  }

  try {
    req.auth = jwt.verify(match[1], getJwtSecret(), {
      issuer: "safar-saathi",
    });
    next();
  } catch (error) {
    if (error.name === "JsonWebTokenError" || error.name === "TokenExpiredError") {
      next(httpError(401, "Your session has expired. Please sign in again."));
      return;
    }
    next(error);
  }
}

function requireAdmin(req, _res, next) {
  if (req.auth?.role !== "admin") {
    next(httpError(403, "Administrator access is required."));
    return;
  }
  next();
}

module.exports = { getJwtSecret, requireAdmin, requireAuth, signAuthToken };
