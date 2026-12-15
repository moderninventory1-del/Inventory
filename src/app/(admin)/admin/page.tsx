// src/app/(admin)/admin/page.tsx
// Admin dashboard — SSR stats & recent items passed to offline-capable AdminDashboardClient

import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { Metadata } from "next";
import AdminDashboardClient from "@/components/admin/AdminDashboardClient";

export const metadata: Metadata = {
  title: "Dashboard",
};

export const revalidate = 15;

async function getStats() {
  try {
    const rows = await prisma.$queryRaw<
      { total: bigint | number; deleted: bigint | number; recent: bigint | number }[]
    >`
      SELECT
        COUNT(*) FILTER (WHERE "isDeleted" = false) as total,
        COUNT(*) FILTER (WHERE "isDeleted" = true) as deleted,
        COUNT(*) FILTER (WHERE "isDeleted" = false AND "createdAt" >= NOW() - INTERVAL '7 days') as recent
      FROM "InventoryItem";
    `;

    if (rows && rows.length > 0) {
      return {
        total: Number(rows[0].total || 0),
        deleted: Number(rows[0].deleted || 0),
        recentCount: Number(rows[0].recent || 0),
      };
    }
  } catch (error) {
    console.error("[Dashboard] Failed to fetch stats:", error);
  }

  return { total: 0, deleted: 0, recentCount: 0 };
}

async function getRecentItems() {
  try {
    return await prisma.inventoryItem.findMany({
      where: { isDeleted: false },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: {
        id: true,
        brand: { select: { id: true, name: true } },
        modelNumber: true,
        category: true,
        frontImage: true,
        createdAt: true,
      },
    });
  } catch (error) {
    console.error("[Dashboard] Failed to fetch recent items:", error);
    return [];
  }
}

export default async function AdminDashboard() {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "admin") redirect("/login");

  const [stats, recentItems] = await Promise.all([getStats(), getRecentItems()]);

  return (
    <AdminDashboardClient
      initialStats={stats}
      initialRecentItems={recentItems}
    />
  );
}
