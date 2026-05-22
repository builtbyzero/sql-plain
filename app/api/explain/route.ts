import { NextResponse } from "next/server";
import { explain } from "@/lib/explain";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const { sql } = await req.json();
    if (typeof sql !== "string") {
      return NextResponse.json({ error: "sql must be a string" }, { status: 400 });
    }
    if (sql.length > 20000) {
      return NextResponse.json({ error: "query too long (20k char limit)" }, { status: 413 });
    }
    const result = explain(sql);
    return NextResponse.json(result);
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "unknown error" }, { status: 500 });
  }
}
