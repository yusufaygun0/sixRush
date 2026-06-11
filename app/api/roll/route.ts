import { randomInt } from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import {
  calculatePercentage,
  DICE_COUNT,
  getRarity,
  RARITY_MESSAGES
} from "@/lib/game";
import { validateNickname } from "@/lib/nickname";
import { checkRollRateLimit, checkSubmissionCooldown, recordSubmission } from "@/lib/rate-limit";
import { getClientIp, hashValue } from "@/lib/security";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RollRequestBody = {
  nickname?: unknown;
};

export async function POST(request: NextRequest) {
  let body: RollRequestBody;

  try {
    body = (await request.json()) as RollRequestBody;
  } catch {
    return errorResponse("Send a valid nickname to roll.", 400);
  }

  const validation = validateNickname(body.nickname);

  if (!validation.ok) {
    return errorResponse(validation.message, 400);
  }

  const ip = getClientIp(request.headers);
  const userAgent = request.headers.get("user-agent");
  const ipHash = hashValue(ip);
  const userAgentHash = hashValue(userAgent);
  const rateLimitKey = ipHash ?? `ua:${userAgentHash ?? "unknown-client"}`;

  const submissionCooldown = checkSubmissionCooldown(rateLimitKey);

  if (!submissionCooldown.allowed) {
    const seconds = Math.max(
      1,
      Math.ceil((submissionCooldown.resetAt - Date.now()) / 1000)
    );
    return errorResponse(
      `Wait ${seconds} seconds before submitting another roll.`,
      429
    );
  }

  const rateLimit = checkRollRateLimit(rateLimitKey);

  if (!rateLimit.allowed) {
    return errorResponse("Slow down, dice master. Try again in a moment.", 429);
  }

  const diceResults = Array.from({ length: DICE_COUNT }, () => randomInt(1, 7));
  const sixCount = diceResults.filter((value) => value === 6).length;
  const percentage = calculatePercentage(sixCount);
  const rarity = getRarity(sixCount);

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("scores")
      .insert({
        nickname: validation.nickname,
        six_count: sixCount,
        percentage,
        rarity,
        ip_hash: ipHash,
        user_agent_hash: userAgentHash
      })
      .select("id,nickname,six_count,percentage,rarity,created_at")
      .single();

    if (error || !data) {
      return errorResponse(
        "The dice rolled, but the leaderboard could not save the score.",
        500
      );
    }

    recordSubmission(rateLimitKey);

    return NextResponse.json(
      {
        score: data,
        diceResults,
        resultMessage: RARITY_MESSAGES[rarity]
      },
      {
        headers: {
          "Cache-Control": "no-store"
        }
      }
    );
  } catch {
    return errorResponse(
      "The dice table is not ready yet. Check the server configuration.",
      500
    );
  }
}

function errorResponse(message: string, status: number) {
  return NextResponse.json(
    { error: message },
    {
      status,
      headers: {
        "Cache-Control": "no-store"
      }
    }
  );
}
