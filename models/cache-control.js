import { InternalServerError } from "infra/errors.js";

function setCacheControl(response, cacheControl) {
  const cacheControlHeader = response.headers.get("cache-control");

  if (cacheControlHeader?.toLowerCase() === cacheControl.toLowerCase()) return;

  response.headers.set("Cache-Control", cacheControl);

  const setHeader = response.headers.set.bind(response.headers);

  response.headers.set = (name, value) => {
    if (name.toLowerCase() === "cache-control") {
      throw new InternalServerError({
        cause: new Error("Header Cache-Control já foi definido."),
      });
    }
    return setHeader(name, value);
  };
}

function noCache(response) {
  setCacheControl(response, "no-cache, no-store, max-age=0, must-revalidate");
}

function swrMaxAge(maxAge = 10) {
  if (!Number.isInteger(maxAge))
    throw new TypeError("maxAge must be an integer.");

  return (_, res, next) => {
    setCacheControl(
      res,
      `public, s-maxage=${maxAge.toString()}, stale-while-revalidate`,
    );
    if (next) return next();
  };
}

export default Object.freeze({
  noCache,
  swrMaxAge,
});
