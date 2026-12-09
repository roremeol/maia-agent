import { resolveAppHost } from "infra/webserver.js";

test("uses APP_DOMAIN as the canonical HTTPS origin", () => {
  expect(resolveAppHost({ APP_DOMAIN: "example.com" })).toBe(
    "https://example.com",
  );
});

test("keeps localhost accessible over HTTP", () => {
  expect(
    resolveAppHost({
      APP_DOMAIN: "localhost",
      NEXT_PUBLIC_WEBSERVER_PORT: "3000",
    }),
  ).toBe("http://localhost:3000");
});

test("rejects APP_DOMAIN values that include a URL scheme or path", () => {
  expect(() => resolveAppHost({ APP_DOMAIN: "https://example.com" })).toThrow(
    "esperado apenas um hostname",
  );
  expect(() => resolveAppHost({ APP_DOMAIN: "example.com/path" })).toThrow(
    "esperado apenas um hostname",
  );
});

test("preserves Vercel preview origin when APP_DOMAIN is omitted", () => {
  expect(
    resolveAppHost({
      NEXT_PUBLIC_VERCEL_ENV: "preview",
      NEXT_PUBLIC_VERCEL_URL: "preview.vercel.app",
    }),
  ).toBe("https://preview.vercel.app");
});
