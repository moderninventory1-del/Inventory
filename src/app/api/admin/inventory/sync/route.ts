// src/app/api/admin/inventory/sync/route.ts
// Admin-only offline database sync endpoint — supports full and incremental delta sync

import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ITEM_CATEGORIES } from "@/types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest): Promise<NextResponse> {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const sinceParam = req.nextUrl.searchParams.get("since")?.trim();
    const serverTime = new Date().toISOString();

    let sinceDate: Date | null = null;
    if (sinceParam) {
      const parsed = new Date(sinceParam);
      if (!Number.isNaN(parsed.getTime())) {
        sinceDate = new Date(parsed.getTime() - 5000);
      }
    }

    const [brands, dbCategories, totalCount] = await Promise.all([
      prisma.brand.findMany({
        orderBy: { name: "asc" },
        select: { id: true, name: true },
      }),
      prisma.category.findMany({
        orderBy: { name: "asc" },
        select: { id: true, name: true },
      }),
      prisma.inventoryItem.count(),
    ]);

    const categories =
      dbCategories.length > 0
        ? dbCategories
        : ITEM_CATEGORIES.map((c) => ({ id: c, name: c }));

    if (!sinceDate) {
      const items = await prisma.inventoryItem.findMany({
        orderBy: { createdAt: "desc" },
        include: { brand: { select: { id: true, name: true } } },
      });

      return NextResponse.json(
        {
          fullSync: true,
          items,
          brands,
          categories,
          totalCount,
          serverTime,
        },
        {
          headers: {
            "Cache-Control": "no-store, no-cache, must-revalidate",
          },
        }
      );
    }

    const updatedItems = await prisma.inventoryItem.findMany({
      where: {
        updatedAt: { gte: sinceDate },
      },
      orderBy: { createdAt: "desc" },
      include: { brand: { select: { id: true, name: true } } },
    });

    return NextResponse.json(
      {
        fullSync: false,
        items: updatedItems,
        brands,
        categories,
        totalCount,
        serverTime,
      },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
        },
      }
    );
  } catch (error) {
    console.error("[/api/admin/inventory/sync GET]", error);
    return NextResponse.json(
      { error: "Failed to sync admin inventory" },
      { status: 500 }
    );
  }
}
