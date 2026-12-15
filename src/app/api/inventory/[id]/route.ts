// src/app/api/inventory/[id]/route.ts
// Single public item lookup API (used by offline shell fallback when back online)

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  try {
    const { id } = await context.params;
    const item = await prisma.inventoryItem.findUnique({
      where: { id, isDeleted: false },
      select: {
        id: true,
        modelNumber: true,
        brandId: true,
        brand: { select: { id: true, name: true } },
        category: true,
        description: true,
        frontImage: true,
        backImage: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!item) {
      return NextResponse.json({ error: "Item not found" }, { status: 404 });
    }

    return NextResponse.json(
      { item },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
        },
      }
    );
  } catch (error) {
    console.error("[/api/inventory/[id] GET]", error);
    return NextResponse.json({ error: "Failed to load item" }, { status: 500 });
  }
}
