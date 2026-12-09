import { NextResponse } from "next/server";
import { waitUntil } from "@vercel/functions";
import { randomUUID as uuidV4 } from "node:crypto";
import {
  InternalServerError,
  MethodNotAllowedError,
  ValidationError,
  NotFoundError,
  UnauthorizedError,
  ForbiddenError,
  UpstreamServiceError,
} from "infra/errors.js";
import logger from "infra/logger.js";
import ip from "infra/ip.js";
import geolocation from "infra/geolocation.js";
import webserver from "infra/webserver.js";
import { buildErrorLog, buildRequestLog } from "infra/request-log.js";

function injectRequestMetadata(request, response, next) {
  request.context = {
    ...request.context,
    requestId: request.headers["x-vercel-id"] || uuidV4(),
    clientIp: ip.extractFromRequest(request),
    geolocation: geolocation.extractFromRequest(request),
  };

  if (next) {
    return next();
  }
}

function injectPaginationHeaders(pagination, endpoint, request, response) {
  const links = [];
  const baseUrl = `${webserver.host}${endpoint}`;

  const searchParams = new URLSearchParams();

  const acceptedParams = [
    "strategy",
    "with_root",
    "with_children",
    "page",
    "per_page",
  ];

  acceptedParams.forEach((param) => {
    if (request?.query?.[param] !== undefined) {
      searchParams.set(param, request.query[param]);
    }
  });

  const pages = [
    { page: pagination.firstPage, rel: "first" },
    { page: pagination.previousPage, rel: "prev" },
    { page: pagination.nextPage, rel: "next" },
    { page: pagination.lastPage, rel: "last" },
  ];

  for (const { page, rel } of pages) {
    if (page) {
      searchParams.set("page", page);
      links.push(`<${baseUrl}?${searchParams.toString()}>; rel="${rel}"`);
    }
  }

  const linkHeaderString = links.join(", ");

  response.setHeader("Link", linkHeaderString);
  response.setHeader("X-Pagination-Total-Rows", pagination.totalRows);
}

function onNoMatchHandler() {
  const publiclErrorObject = new MethodNotAllowedError();
  return NextResponse.json(publiclErrorObject, {
    status: publiclErrorObject.statusCode,
  });
}

function onErrorHandler(error, request) {
  if (
    error instanceof ValidationError ||
    error instanceof NotFoundError ||
    error instanceof UnauthorizedError ||
    error instanceof ForbiddenError ||
    error instanceof UpstreamServiceError
  ) {
    logger.info(buildErrorLog(error, request));

    return NextResponse.json(error, { status: error.statusCode });
  }

  const publiclErrorObject = new InternalServerError({
    cause: error,
    statusCode: error.statusCode,
  });

  logger.error(buildErrorLog(error, request));

  return NextResponse.json(publiclErrorObject, {
    status: publiclErrorObject.statusCode,
  });
}

function logRequest(request, response, next) {
  // O request.signal avisa se o cliente cancelou a requisição ou fechou a conexão
  const { signal } = request;

  logger.info(buildRequestLog(request));

  let resolve;
  const flushPromise = new Promise((res) => (resolve = res));

  waitUntil(flushPromise);

  signal.addEventListener("abort", async () => {
    try {
      await logger.flush();
    } finally {
      resolve();
    }
  });

  if (next) {
    return next();
  }
}

const controller = {
  injectRequestMetadata,
  injectPaginationHeaders,
  onNoMatchHandler,
  onErrorHandler,
  logRequest,
};

export default controller;
