// src/app/api/inventory/sync/route.ts
// Public offline database sync endpoint — supports full sync and incremental delta sync (?since=ISO)
// NEVER exposes boxLocation, isDeleted, deletedAt, or deleted items

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ITEM_CATEGORIES } from "@/types";

export const dynamic = "force-dynamic";

const PUBLIC_ITEM_SELECT = {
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
} as const;

export async function GET(req: NextRequest): Promise<NextResponse> {
  try {
    const sinceParam = req.nextUrl.searchParams.get("since")?.trim();
    const serverTime = new Date().toISOString();

    let sinceDate: Date | null = null;
    if (sinceParam) {
      const parsed = new Date(sinceParam);
      if (!Number.isNaN(parsed.getTime())) {
        // Subtract 5 seconds safety overlap to prevent missing boundary updates
        sinceDate = new Date(parsed.getTime() - 5000);
      }
    }

    const [brands, dbCategories, totalActive] = await Promise.all([
      prisma.brand.findMany({
        orderBy: { name: "asc" },
        select: { id: true, name: true },
      }),
      prisma.category.findMany({
        orderBy: { name: "asc" },
        select: { name: true },
      }),
      prisma.inventoryItem.count({ where: { isDeleted: false } }),
    ]);

    const categories =
      dbCategories.length > 0 ? dbCategories.map((c) => c.name) : ITEM_CATEGORIES;

    if (!sinceDate) {
      const items = await prisma.inventoryItem.findMany({
        where: { isDeleted: false },
        orderBy: { createdAt: "desc" },
        select: PUBLIC_ITEM_SELECT,
      });

      return NextResponse.json(
        {
          fullSync: true,
          items,
          deletedIds: [] as string[],
          brands,
          categories,
          totalActive,
          serverTime,
        },
        {
          headers: {
            "Cache-Control": "no-store, no-cache, must-revalidate",
          },
        }
      );
    }

    const [updatedItems, deletedRows] = await Promise.all([
      prisma.inventoryItem.findMany({
        where: {
          isDeleted: false,
          updatedAt: { gte: sinceDate },
        },
        orderBy: { createdAt: "desc" },
        select: PUBLIC_ITEM_SELECT,
      }),
      prisma.inventoryItem.findMany({
        where: {
          isDeleted: true,
          OR: [
            { deletedAt: { gte: sinceDate } },
            { updatedAt: { gte: sinceDate } },
          ],
        },
        select: { id: true },
      }),
    ]);

    return NextResponse.json(
      {
        fullSync: false,
        items: updatedItems,
        deletedIds: deletedRows.map((d) => d.id),
        brands,
        categories,
        totalActive,
        serverTime,
      },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
        },
      }
    );
  } catch (error) {
    console.error("[/api/inventory/sync GET]", error);
    return NextResponse.json(
      { error: "Failed to sync inventory" },
      { status: 500 }
    );
  }
}
