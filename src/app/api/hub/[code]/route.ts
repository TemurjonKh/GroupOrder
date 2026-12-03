import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { roundPhase } from "@/lib/round";

// The NFC/QR Hub on the desk polls this once a minute and sets its light. No login: the invite
// code is the permission, and the answer holds counts and times only.
const LIGHTS = { open: "green", closing: "amber", closed: "red", finalized: "red", ordered: "blue", none: "off" } as const;

type HubRow = {
  group_name: string; round_status: "open" | "finalized" | "ordered" | null; deadline: string | null; mode: string | null;
  answered: number; not_joining: number; no_answer: number; members: number;
};

export async function GET(request: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false },
  });
  const { data, error } = await supabase.rpc("hub_status", { p_code: code });
  if (error) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  const row = (data as HubRow[] | null)?.[0];
  if (!row) return NextResponse.json({ error: "unknown_group" }, { status: 404 });

  const phase = row.round_status ? roundPhase({ status: row.round_status, deadline: row.deadline }) : "none";
  const secondsLeft = row.deadline && row.round_status === "open" ? Math.max(0, Math.round((Date.parse(row.deadline) - Date.now()) / 1000)) : null;
  return NextResponse.json(
    {
      group: row.group_name,
      phase,
      light: LIGHTS[phase],
      mode: row.mode,
      deadline: row.deadline,
      seconds_left: secondsLeft,
      members: row.members,
      answered: row.answered,
      not_joining: row.not_joining,
      no_answer: row.no_answer,
      open_url: `${new URL(request.url).origin}/g/${encodeURIComponent(code)}/now`,
    },
    { headers: { "cache-control": "no-store", "access-control-allow-origin": "*" } },
  );
}
