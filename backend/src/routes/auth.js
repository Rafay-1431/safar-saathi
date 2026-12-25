const bcrypt = require("bcryptjs");
const express = require("express");
const { z } = require("zod");
const User = require("../models/User");
const { requireAuth, signAuthToken } = require("../middleware/requireAuth");
const { asyncHandler, httpError } = require("../utils/asyncHandler");
const createRateLimiter = require("../utils/rateLimiter");

const router = express.Router();
const authLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 10,
  message: "Too many sign-in attempts. Please try again in a minute.",
});
const emailSchema = z.string().trim().email().max(254).transform((value) => value.toLowerCase());
const passwordSchema = z.string().min(8).max(72);

const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: emailSchema,
  password: passwordSchema,
}).strict();
const loginSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
}).strict();
function publicUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    provider: "email",
    avatar: null,
    role: user.role,
  };
}

function authResponse(res, user, status = 200) {
  res.status(status).json({
    success: true,
    data: { token: signAuthToken(user), user: publicUser(user) },
  });
}

router.post(
  "/register",
  authLimiter,
  asyncHandler(async (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      throw httpError(400, parsed.error.issues[0].message);
    }

    const existing = await User.exists({ email: parsed.data.email });
    if (existing) {
      throw httpError(409, "An account with this email already exists.");
    }

    const user = await User.create({
      name: parsed.data.name,
      email: parsed.data.email,
      passwordHash: await bcrypt.hash(parsed.data.password, 12),
    });
    authResponse(res, user, 201);
  }),
);

router.post(
  "/login",
  authLimiter,
  asyncHandler(async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      throw httpError(400, parsed.error.issues[0].message);
    }

    const user = await User.findOne({ email: parsed.data.email }).select("+passwordHash");
    if (!user?.passwordHash || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) {
      throw httpError(401, "Email or password is incorrect.");
    }
    authResponse(res, user);
  }),
);

router.get(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.auth.sub);
    if (!user) {
      throw httpError(401, "This account no longer exists. Please sign in again.");
    }
    res.json({ success: true, data: publicUser(user) });
  }),
);

module.exports = router;
