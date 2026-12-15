// src/app/api/inventory/route.ts
// Public inventory API — cursor-based pagination, forward subsequence search, model-first ranking
// NEVER exposes boxLocation, isDeleted, or deleted items

import { NextRequest, NextResponse } from "next/server";
import { searchPublicInventory } from "@/lib/search";

export const dynamic = "force-dynamic";

const DEFAULT_LIMIT = 15;
const MAX_LIMIT = 48;

export async function GET(req: NextRequest): Promise<NextResponse> {
  try {
    const { searchParams } = req.nextUrl;

    const search = searchParams.get("search")?.trim() ?? "";
    const category = searchParams.get("category")?.trim() ?? "";
    const brandId = searchParams.get("brand")?.trim() ?? "";
    const sort = searchParams.get("sort") === "oldest" ? "oldest" : "latest";
    const cursor = searchParams.get("cursor") ?? undefined;
<<<<<<< HEAD
    const limitRaw = parseInt(searchParams.get("limit") ?? String(DEFAULT_LIMIT), 10);
    const limit = Math.min(Math.max(1, Number.isFinite(limitRaw) ? limitRaw : DEFAULT_LIMIT), MAX_LIMIT);
=======
    const limitRaw = parseInt(searchParams.get("limit") ?? String(DEFAULT_LIMIT));
    const limit = Math.min(Math.max(1, limitRaw), MAX_LIMIT);
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a

    const response = await searchPublicInventory({
      search,
      category,
      brandId,
      sort,
      cursor,
      limit,
    });

    return NextResponse.json(response, {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    });
  } catch (error) {
    console.error("[/api/inventory GET]", error);
    return NextResponse.json(
      { error: "Failed to fetch inventory" },
      { status: 500 }
    );
  }
}
