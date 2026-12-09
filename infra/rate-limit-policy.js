const defaultPaths = ["/api/"];
const defaultLimits = {
  general: { requests: 1000, window: "5 m" },
  "PATCH /api/v1/activation": { requests: 50, window: "30 m" },
  "POST /api/v1/contents": { requests: 50, window: "30 m" },
  "POST /api/v1/recovery": { requests: 50, window: "30 m" },
  "PATCH /api/v1/recovery": { requests: 50, window: "30 m" },
  "DELETE /api/v1/session": { requests: 50, window: "30 m" },
  "POST /api/v1/session": { requests: 50, window: "30 m" },
  "POST /api/v1/users": { requests: 50, window: "30 m" },
};

/** Resolve a rate limit without allowing environment configuration to remove API protection.
 * @example resolveRateLimit("POST", "/api/v1/session", "127.0.0.1")
 * @param {string} method @param {string} path @param {string} clientIp
 * @param {string|undefined} configuredLimits
 */
export function resolveRateLimit(method, path, clientIp, configuredLimits) {
  const overrides = configuredLimits ? JSON.parse(configuredLimits) : {};
  if (!overrides || typeof overrides !== "object" || Array.isArray(overrides)) {
    throw new TypeError("RATE_LIMITS: invalid value; expected an object.");
  }
  const paths = readAdditionalPaths(overrides.rateLimitPaths);
  if (![...defaultPaths, ...paths].some((prefix) => path.startsWith(prefix))) {
    return null;
  }
  const limitKey = `${method} ${path}`;
  const specific =
    Object.hasOwn(defaultLimits, limitKey) ||
    Object.hasOwn(overrides, limitKey);
  const policy =
    overrides[specific ? limitKey : "general"] ??
    defaultLimits[specific ? limitKey : "general"];
  validatePolicy(policy, specific ? limitKey : "general");
  return {
    requests: policy.requests,
    window: policy.window,
    identifier: specific ? `${clientIp}:${method}:${path}` : clientIp,
  };
}

/** @param {unknown} input @returns {string[]} */
function readAdditionalPaths(input) {
  if (input === undefined) return [];
  if (
    !Array.isArray(input) ||
    input.some(
      (path) =>
        typeof path !== "string" || !path.startsWith("/") || path.length < 2,
    )
  ) {
    throw new TypeError(
      "RATE_LIMITS.rateLimitPaths: invalid value; expected an array of path prefixes.",
    );
  }
  return input;
}

/** @param {unknown} input @param {string} key */
function validatePolicy(input, key) {
  if (
    !input ||
    typeof input !== "object" ||
    !Number.isSafeInteger(input.requests) ||
    input.requests < 1 ||
    typeof input.window !== "string" ||
    !/^\d+ [smhd]$/.test(input.window)
  ) {
    throw new TypeError(
      `RATE_LIMITS[${JSON.stringify(key)}]: invalid value; expected positive requests and a time window like "5 m".`,
    );
  }
}
