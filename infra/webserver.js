const externalHost = async () => {
  if (!host.includes("localhost")) return host;

  const response = await fetch("http://localhost:4040/api/tunnels", {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
    },
  });

  if (response.status != 200) return host;

  const responseBody = await response.json();

  return responseBody?.tunnels[0]?.public_url;
};

const isServerlessRuntime = !!process.env.NEXT_PUBLIC_VERCEL_ENV;

const isBuildTime = process.env.NEXT_PHASE === "phase-production-build";

const isProduction = process.env.NEXT_PUBLIC_VERCEL_ENV === "production";

/** Resolve the public origin for links and callbacks.
 * @example resolveAppHost({ APP_DOMAIN: "example.com" })
 */
export function resolveAppHost(environment) {
  const domain = environment.APP_DOMAIN;
  if (domain) {
    if (
      !/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*$/i.test(
        domain,
      )
    ) {
      throw new TypeError(
        `APP_DOMAIN=${JSON.stringify(domain)}: esperado apenas um hostname, sem protocolo, porta ou caminho.`,
      );
    }
    return domain === "localhost"
      ? `http://localhost:${environment.NEXT_PUBLIC_WEBSERVER_PORT}`
      : `https://${domain}`;
  }
  if (environment.NEXT_PUBLIC_VERCEL_ENV === "production")
    return `https://${environment.NEXT_PUBLIC_WEBSERVER_HOST}`;
  if (environment.NEXT_PUBLIC_VERCEL_ENV)
    return `https://${environment.NEXT_PUBLIC_VERCEL_URL}`;
  return `http://${environment.NEXT_PUBLIC_WEBSERVER_HOST}:${environment.NEXT_PUBLIC_WEBSERVER_PORT}`;
}

const host = resolveAppHost(process.env);

export default Object.freeze({
  host,
  externalHost,
  isBuildTime,
  isProduction,
  isServerlessRuntime,
});
