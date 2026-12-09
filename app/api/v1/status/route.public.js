import { NextResponse } from "next/server";
import database from "infra/database.js";
import { readServiceStatus } from "infra/status.js";

// Define que esta rota é estática e deve ser revalidada a cada 60 segundos (1 minutos)
export const revalidate = 60;

/** Report application readiness. Example: GET /api/v1/status. */
export async function GET() {
  const result = await readServiceStatus({
    query: (sql) => database.probe(sql),
    poolStats: () => database.poolStats(),
    queryStats: () => database.queryStats(),
    now: () => new Date(),
  });
  return NextResponse.json(result.body, {
    status: result.statusCode,
  });
}
