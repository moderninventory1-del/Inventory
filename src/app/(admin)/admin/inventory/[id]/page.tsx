// src/app/(admin)/admin/inventory/[id]/page.tsx
// Admin Item Detail Page — SSR fetch passed to offline-capable AdminItemDetailClient

import { notFound, redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { Metadata } from "next";
import type { InventoryItem } from "@/types";
import AdminItemDetailClient from "@/components/admin/AdminItemDetailClient";

interface PageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  try {
    const { id } = await params;
    const item = await prisma.inventoryItem.findUnique({
      where: { id },
      select: { brand: { select: { name: true } }, modelNumber: true },
    });

    if (!item) return { title: "Item Not Found | Admin" };

    return {
      title: `${item.brand.name} ${item.modelNumber} | Admin Details`,
    };
  } catch (err) {
    console.error("[Admin generateMetadata error]", err);
    return { title: "Item Details | Admin" };
  }
}

export const dynamic = "force-dynamic";

export default async function AdminItemDetailPage({ params }: PageProps) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "admin") {
    redirect("/login");
  }

  const { id } = await params;

  let item = null;
<<<<<<< HEAD
  let dbFailed = false;
=======
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
  try {
    item = await prisma.inventoryItem.findUnique({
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
  } catch (err) {
<<<<<<< HEAD
    dbFailed = true;
    console.error(`[AdminItemDetailPage] Error fetching item ${id}:`, err);
  }

  if (!item && !dbFailed) notFound();

  return (
    <AdminItemDetailClient
      itemId={id}
      initialItem={(item as unknown as InventoryItem) || null}
=======
    console.error(`[AdminItemDetailPage] Error fetching item ${id}:`, err);
  }

  if (!item) notFound();

  return (
    <AdminItemDetailClient
      itemId={item.id}
      initialItem={item as unknown as InventoryItem}
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
    />
  );
}
