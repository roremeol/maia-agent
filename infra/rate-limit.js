import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

import { ServiceError } from "infra/errors.js";
import webserver from "infra/webserver.js";
import ip from "infra/ip.js";
import { resolveRateLimit } from "infra/rate-limit-policy.js";

async function check(request) {
  const limit = resolveRateLimit(
    request.method,
    request.nextUrl.pathname,
    ip.extractFromRequest(request),
    process.env.RATE_LIMITS,
  );
  if (!limit) return { success: true };

  if (
    !process.env.UPSTASH_REDIS_REST_URL ||
    !process.env.UPSTASH_REDIS_REST_TOKEN
  ) {
    if (
      !webserver.isServerlessRuntime &&
      process.env.NODE_ENV !== "production"
    ) {
      return { success: true };
    }

    throw new ServiceError({
      message:
        "Variáveis de ambiente UPSTASH_REDIS_REST_URL ou UPSTASH_REDIS_REST_TOKEN não encontradas.",
      action:
        "Configure as variáveis de ambiente UPSTASH_REDIS_REST_URL e UPSTASH_REDIS_REST_TOKEN para habilitar o serviço de rate-limiting.",
      context: {
        upstashRedisRestUrl: process.env.UPSTASH_REDIS_REST_URL ? true : false,
        upstashRedisRestToken: process.env.UPSTASH_REDIS_REST_TOKEN
          ? true
          : false,
      },
      errorLocationCode: "MIDDLEWARE:RATE_LIMIT:CHECK:ENV_MISSING",
    });
  }

  let timeout;

  try {
    const generalRateLimit = new Ratelimit({
      redis: Redis.fromEnv(),
      limiter: Ratelimit.slidingWindow(limit.requests, limit.window),
    });

    const timeoutPromise = new Promise((_, reject) => {
      timeout = setTimeout(() => {
        reject(new Error("Upstash não respondeu dentro de 4s."));
      }, 4000);
    });

    return await Promise.race([
      generalRateLimit.limit(limit.identifier),
      timeoutPromise,
    ]);
  } catch (error) {
    throw new ServiceError({
      cause: error,
    });
  } finally {
    clearTimeout(timeout);
  }
}

export default Object.freeze({
  check,
});
