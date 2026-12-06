// src/app/api/admin/inventory/[id]/route.ts
// Admin-only single item lookup API

import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const item = await prisma.inventoryItem.findUnique({
      where: { id },
      select: {
        id: true,
        modelNumber: true,
        brandId: true,
        brand: { select: { id: true, name: true } },
        category: true,
        description: true,
        boxLocation: true,
        frontImage: true,
        backImage: true,
        isDeleted: true,
        deletedAt: true,
        isNotSure: true,
        notSureAt: true,
        notSureRemarks: true,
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
    console.error("[/api/admin/inventory/[id] GET]", error);
    return NextResponse.json({ error: "Failed to load admin item" }, { status: 500 });
  }
}
