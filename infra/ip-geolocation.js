import axios from "axios";
import { join } from "node:path";
import * as fs from "node:fs";
import { Reader } from "maxmind";
import { isIP } from "node:net";

/** Normalize approximate coordinates without manufacturing a fallback.
 * @example normalizeLocation({lat: 0, lon: -40, source: 'maxmind'})
 * @param {object|null} location
 * @returns {object|null}
 */
export function normalizeLocation(location) {
  if (
    !location ||
    [location.lat, location.lon].some(
      (v) =>
        !["number", "string"].includes(typeof v) || String(v).trim() === "",
    )
  )
    return null;
  const lat = Number(location.lat),
    lon = Number(location.lon);
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lon) ||
    Math.abs(lat) > 90 ||
    Math.abs(lon) > 180 ||
    (lat === 0 && lon === 0)
  )
    return null;
  return {
    lat,
    lon,
    source: location.source || "unknown",
    city: location.city || null,
    region: location.region || null,
    country: location.country || null,
    accuracy_km:
      Number.isFinite(location.accuracy_km) && location.accuracy_km > 0
        ? location.accuracy_km
        : null,
  };
}

/** Location failures must never prevent circulation. @example resolveLoanLocation(input, resolver)
 * @param {{geolocation?: object, clientIp?: string}} input
 * @param {(ip: string) => Promise<object|null>} resolveIp
 * @returns {Promise<object|null>}
 */
export async function resolveLocation(input, resolveIp) {
  const headers = normalizeLocation(input.geolocation);
  if (headers) return headers;
  try {
    return normalizeLocation(await resolveIp(input.clientIp || "127.0.0.1"));
  } catch {
    return null;
  }
}

let lookup;
/** Prefer local resolution so receipts do not depend on an external service.
 * @example getGeolocation('177.139.3.106')
 * @param {string} ip @param {boolean} testMode @returns {Promise<object|null>}
 */
async function getGeolocation(ip, testMode = false) {
  if (!isIP(ip) || ip === "127.0.0.1" || ip === "::1") return null;
  const local = readLocalLocation(ip);
  if (local || testMode || !process.env.IPINFO_TOKEN) return local;
  try {
    const response = await axios.get(
      `https://ipinfo.io/${encodeURIComponent(ip)}/json`,
      {
        params: { token: process.env.IPINFO_TOKEN },
        timeout: 1500,
      },
    );
    return parseIpInfoLocation(response.data);
  } catch {
    return null;
  }
}
/** @param {string} ip @returns {object|null} */
function readLocalLocation(ip) {
  try {
    lookup ||= new Reader(
      fs.readFileSync(
        join(process.cwd(), "infra", "data", "GeoLite2-City.mmdb"),
      ),
    );
    const record = lookup.get(ip);
    const normalized = normalizeLocation({
      lat: record?.location?.latitude,
      lon: record?.location?.longitude,
      source: "maxmind",
      city: record?.city?.names?.["pt-BR"] || record?.city?.names?.en,
      region:
        record?.subdivisions?.[0]?.names?.["pt-BR"] ||
        record?.subdivisions?.[0]?.names?.en,
      country: record?.country?.iso_code,
      accuracy_km: record?.location?.accuracy_radius,
    });
    return normalized
      ? {
          ...normalized,
          timezone: record?.location?.time_zone,
          remainingRequests: 9999,
        }
      : null;
  } catch {
    return null;
  }
}
/** Missing coordinates remain missing. @example parseIpInfoLocation({}) // null
 * @param {object} record @returns {object|null}
 */
export function parseIpInfoLocation(record) {
  const [lat, lon] = record?.loc?.split(",") || [];
  return normalizeLocation({
    lat,
    lon,
    source: "ipinfo",
    city: record?.city,
    region: record?.region,
    country: record?.country,
  });
}
export default Object.freeze({ getGeolocation });
