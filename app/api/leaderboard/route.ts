import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const VALID_PERIODS = new Set(["today", "all_time"]);

export async function GET(request: NextRequest) {
  const period = request.nextUrl.searchParams.get("period") ?? "all_time";

  if (!VALID_PERIODS.has(period)) {
    return NextResponse.json(
      { error: "Choose either today or all_time for the leaderboard." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const supabase = getSupabaseAdmin();
    let query = supabase
      .from("scores")
      .select("id,nickname,six_count,percentage,rarity,created_at");

    if (period === "today") {
      const { start, end } = getTodayUtcRange();
      query = query.gte("created_at", start).lt("created_at", end);
    }

    const { data, error } = await query
      .order("six_count", { ascending: false })
      .order("created_at", { ascending: true })
      .limit(10);

    if (error) {
      return NextResponse.json(
        { error: "The leaderboard is taking a short break. Try again soon." },
        { status: 500, headers: { "Cache-Control": "no-store" } }
      );
    }

    return NextResponse.json(
      {
        period,
        scores: data ?? [],
        generatedAt: new Date().toISOString()
      },
      {
        headers: {
          "Cache-Control": "no-store"
        }
      }
    );
  } catch {
    return NextResponse.json(
      { error: "The leaderboard is not configured yet." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}

function getTodayUtcRange() {
  const now = new Date();
  const start = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  );
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 1);

  return {
    start: start.toISOString(),
    end: end.toISOString()
  };
}
