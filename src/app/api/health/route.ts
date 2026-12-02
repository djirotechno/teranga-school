import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await db.execute(sql`SELECT 1`);
    return NextResponse.json(
      {
        status: "ok",
        service: "teranga-scool",
        database: "connected",
        timestamp: new Date().toISOString(),
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("[Healthcheck] Erreur base de données :", error);
    return NextResponse.json(
      {
        status: "error",
        service: "teranga-scool",
        database: "disconnected",
      },
      { status: 503 }
    );
  }
}
