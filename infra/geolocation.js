import { isInSubnet, isIP } from "is-in-subnet";

// import webserver from "infra/webserver.js";

function extractFromRequest(request) {
  if (isRequestFromCloudflare(request)) {
    // Vercel via Cloudflare
    return {
      source: "cloudflare",
      lat:
        request instanceof Request
          ? request.headers.get("cf-iplatitude") // edge runtime
          : request.headers["cf-iplatitude"], // node runtime
      lon:
        request instanceof Request
          ? request.headers.get("cf-iplongitude") // edge runtime
          : request.headers["cf-iplongitude"], // node runtime
      city:
        request instanceof Request
          ? request.headers.get("cf-ipcity") // edge runtime
          : request.headers["cf-ipcity"], // node runtime
      region:
        request instanceof Request
          ? request.headers.get("cf-region-code") // edge runtime
          : request.headers["cf-region-code"], // node runtime
      country:
        request instanceof Request
          ? request.headers.get("cf-ipcountry") // edge runtime
          : request.headers["cf-ipcountry"], // node runtime
      timezone:
        request instanceof Request
          ? request.headers.get("cf-timezone") // edge runtime
          : request.headers["cf-timezone"], // node runtime
    };
  }

  return {
    source: "vercel",
    lat:
      request instanceof Request
        ? request.headers.get("x-vercel-ip-latitude") // edge runtime
        : request.headers["x-vercel-ip-latitude"], // node runtime
    lon:
      request instanceof Request
        ? request.headers.get("x-vercel-ip-longitude") // edge runtime
        : request.headers["x-vercel-ip-longitude"], // node runtime
    city:
      request instanceof Request
        ? request.headers.get("x-vercel-ip-city") // edge runtime
        : request.headers["x-vercel-ip-city"], // node runtime
    region:
      request instanceof Request
        ? request.headers.get("x-vercel-ip-country-region") // edge runtime
        : request.headers["x-vercel-ip-country-region"], // node runtime
    country:
      request instanceof Request
        ? request.headers.get("x-vercel-ip-country") // edge runtime
        : request.headers["x-vercel-ip-country"], // node runtime
    timezone:
      request instanceof Request
        ? request.headers.get("x-vercel-ip-timezone") // edge runtime
        : request.headers["x-vercel-ip-timezone"], // node runtime
  };
}

function isRequestFromCloudflare(request) {
  let proxyIp;
  try {
    proxyIp =
      request instanceof Request
        ? request.headers.get("x-vercel-proxied-for")?.split(", ").at(-1) // edge runtime
        : request.headers["x-vercel-proxied-for"]?.split(", ").at(-1); // node runtime
  } catch (error) {
    return false;
  }

  return !!isIP(proxyIp) && isInSubnet(proxyIp, cloudflareIPs);
}

const cloudflareIPs = [
  "172.64.0.0/13",
  "162.158.0.0/15",
  "108.162.192.0/18",
  "198.41.128.0/17",
  "173.245.48.0/20",
  "103.21.244.0/22",
  "103.22.200.0/22",
  "103.31.4.0/22",
  "141.101.64.0/18",
  "190.93.240.0/20",
  "188.114.96.0/20",
  "197.234.240.0/22",
  "104.16.0.0/13",
  "104.24.0.0/14",
  "131.0.72.0/22",
  "2400:cb00::/32",
  "2606:4700::/32",
  "2803:f800::/32",
  "2405:b500::/32",
  "2405:8100::/32",
  "2a06:98c0::/29",
  "2c0f:f248::/32",
];

export default Object.freeze({
  extractFromRequest,
  isRequestFromCloudflare,
});
