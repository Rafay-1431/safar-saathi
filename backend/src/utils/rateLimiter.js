const MAX_TRACKED_CLIENTS = 10000;

function createRateLimiter({ windowMs, max, message }) {
  if (!Number.isInteger(windowMs) || windowMs < 1) {
    throw new TypeError("windowMs must be a positive integer.");
  }
  if (!Number.isInteger(max) || max < 1) {
    throw new TypeError("max must be a positive integer.");
  }

  const clients = new Map();

  return (req, res, next) => {
    const now = Date.now();
    const clientKey = req.ip || req.socket?.remoteAddress || "unknown";
    let client = clients.get(clientKey);

    if (!client || client.resetAt <= now) {
      if (!client && clients.size >= MAX_TRACKED_CLIENTS) {
        for (const [key, entry] of clients) {
          if (entry.resetAt <= now) {
            clients.delete(key);
          }
        }
        if (clients.size >= MAX_TRACKED_CLIENTS) {
          clients.delete(clients.keys().next().value);
        }
      }

      client = { count: 0, resetAt: now + windowMs };
      clients.set(clientKey, client);
    }

    res.set("RateLimit-Limit", String(max));
    res.set("RateLimit-Remaining", String(Math.max(0, max - client.count - 1)));
    res.set(
      "RateLimit-Reset",
      String(Math.ceil((client.resetAt - now) / 1000)),
    );

    if (client.count >= max) {
      res.set(
        "Retry-After",
        String(Math.max(1, Math.ceil((client.resetAt - now) / 1000))),
      );
      res.status(429).json({
        success: false,
        error: message || "Too many requests. Please try again shortly.",
      });
      return;
    }

    client.count += 1;
    next();
  };
}

module.exports = createRateLimiter;
