import { NextResponse } from "next/server";
import { ServiceError, UnauthorizedError } from "infra/errors.js";
import logger from "infra/logger.js";
import { buildErrorLog } from "infra/request-log.js";
import rateLimit from "infra/rate-limit.js";
import underMaintenance from "infra/under-maintenance.js";
import webserver from "infra/webserver.js";
import ip from "infra/ip.js";

export const config = {
  matcher: ["/((?!_next/static|va/|favicon|manifest).*)"],
};

export async function middleware(request) {
  if (webserver.isProduction && !ip.isRequestFromCloudflare(request)) {
    const publicErrorObject = new UnauthorizedError({
      message: "Host não autorizado. Por favor, acesse https://grio.club.",
      action: "Não repita esta requisição.",
    });

    logger.info(buildErrorLog(publicErrorObject, request));

    return new NextResponse(JSON.stringify(publicErrorObject), {
      status: 401,
      headers: {
        "content-type": "application/json",
      },
    });
  }

  const isUnderMaintenance = underMaintenance.check(request);

  if (isUnderMaintenance) {
    return new NextResponse(isUnderMaintenance.body, {
      status: isUnderMaintenance.status,
      headers: {
        "content-type": "application/json",
      },
    });
  }

  const url = request.nextUrl;

  try {
    const rateLimitResult = await rateLimit.check(request);

    if (!rateLimitResult.success) {
      return NextResponse.json(
        { error: "Limite de requisições atingido." },
        { status: 429 },
      );
    }

    if (url.pathname === "/api/v1/swr") {
      return new NextResponse(JSON.stringify({ timestamp: Date.now() }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    return NextResponse.next();
  } catch (error) {
    logger.error(buildErrorLog(error, request));
    return NextResponse.json(new ServiceError({}), { status: 503 });
  }
}
