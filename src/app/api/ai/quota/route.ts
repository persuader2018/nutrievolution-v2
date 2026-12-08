import { NextRequest, NextResponse } from "next/server";
import { checkServerAiQuota, FREE_MONTHLY_AI_LIMIT } from "@/lib/aiQuota";

export async function GET(req: NextRequest) {
  const check = await checkServerAiQuota(req);

  if (!check.allowed) {
    if (check.code === "QUOTA_EXCEEDED") {
      return NextResponse.json(
        {
          authenticated: true,
          used: check.used,
          limit: FREE_MONTHLY_AI_LIMIT,
          remaining: 0,
          isPro: false,
          month: check.month,
        },
        { status: 200 }
      );
    }

    return NextResponse.json(
      {
        authenticated: false,
        used: 0,
        limit: FREE_MONTHLY_AI_LIMIT,
        remaining: 0,
        isPro: false,
        month: check.month,
        code: check.code,
        error: check.error,
      },
      { status: check.status }
    );
  }

  return NextResponse.json({
    authenticated: true,
    used: check.used,
    limit: check.isPro ? null : FREE_MONTHLY_AI_LIMIT,
    remaining: check.remaining,
    isPro: check.isPro,
    month: check.month,
  });
}
