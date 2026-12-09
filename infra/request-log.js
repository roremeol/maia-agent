const allowedMethods = new Set([
  "GET",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
  "HEAD",
  "OPTIONS",
]);
const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const allowedErrorNames = new Set([
  "ValidationError",
  "NotFoundError",
  "UnauthorizedError",
  "ForbiddenError",
  "UpstreamServiceError",
  "InternalServerError",
  "ServiceError",
  "MethodNotAllowedError",
]);

/** Builds an allowlisted request event. Example: buildRequestLog({ method: "GET" }). */
export function buildRequestLog(request) {
  // Arbitrary request fields can contain credentials even when their keys look harmless.
  const event = { event: "http_request" };
  const method = request?.method;
  const requestId = request?.context?.requestId;
  if (allowedMethods.has(method)) event.method = method;
  if (typeof requestId === "string" && uuidPattern.test(requestId)) {
    event.request_id = requestId;
  }
  return event;
}

/** Builds a detailed local error event or an allowlisted remote event.
 * @example buildErrorLog(new Error("Query failed"), { method: "GET" });
 */
export function buildErrorLog(error, request, environment = process.env) {
  const event = { ...buildRequestLog(request), event: "http_error" };
  const statusCode = error?.statusCode;
  const errorName = error?.name;
  event.status_code =
    Number.isInteger(statusCode) && statusCode >= 400 && statusCode <= 599
      ? statusCode
      : 500;
  event.error_name = allowedErrorNames.has(errorName)
    ? errorName
    : "UnknownError";
  if (isLocalDevelopmentLogging(environment)) {
    event.request_url = request?.url;
    event.error_details = describeError(error);
  }
  return event;
}

/** Keep diagnostic details on the local console, never on an external transport.
 * @example isLocalDevelopmentLogging({ NODE_ENV: "development" });
 */
export function isLocalDevelopmentLogging(environment) {
  return (
    environment.NODE_ENV === "development" &&
    !environment.VERCEL_ENV &&
    !environment.AXIOM_DATASET
  );
}

/** Describe an error and its causes without traversing arbitrary request objects.
 * @example describeError(new Error("Query failed"));
 */
export function describeError(error, seen = new Set()) {
  if (error === null || typeof error !== "object") {
    return { value: String(error) };
  }
  if (seen.has(error)) return { circular_cause: true };
  seen.add(error);
  const details = {};
  for (const key of [
    "name",
    "message",
    "stack",
    "code",
    "detail",
    "hint",
    "constraint",
    "table",
  ]) {
    if (typeof error[key] === "string") details[key] = error[key];
  }
  if (error.cause !== undefined)
    details.cause = describeError(error.cause, seen);
  return details;
}
