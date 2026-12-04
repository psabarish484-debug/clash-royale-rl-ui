import { NextResponse } from "next/server";
export const dynamic = "force-dynamic";
export async function GET() {
  const backendUrl = process.env.BACKEND_STATE_URL;
  if (!backendUrl) return NextResponse.json({ connected: false }, { status: 200 });
  try {
    const res = await fetch(backendUrl, { cache: "no-store", headers: { "ngrok-skip-browser-warning": "true" }, signal: AbortSignal.timeout(1200) });
    if (!res.ok) return NextResponse.json({ connected: false }, { status: 200 });
    const data = await res.json();
    return NextResponse.json({ connected: true, state: data }, { status: 200 });
  } catch {
    return NextResponse.json({ connected: false }, { status: 200 });
  }
}
