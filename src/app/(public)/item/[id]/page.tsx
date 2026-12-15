// src/app/(public)/item/[id]/page.tsx
// Public item detail page — SSR metadata & initial item passed to offline-capable ItemDetailClient

import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import type { Metadata } from "next";
import type { PublicInventoryItem } from "@/types";
import ItemDetailClient from "@/components/public/ItemDetailClient";

interface PageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  try {
    const { id } = await params;
    const item = await prisma.inventoryItem.findUnique({
      where: { id, isDeleted: false },
      select: {
        brand: { select: { name: true } },
        modelNumber: true,
        category: true,
        frontImage: true,
      },
    });

    if (!item) return { title: "Spare Part Not Found | Modern Electronics" };

    return {
      title: `${item.brand.name} ${item.modelNumber} — ${item.category} | Modern Electronics`,
      description: `Check availability for ${item.brand.name} ${item.modelNumber} (${item.category}). Genuine TV spare parts at Modern Electronics, Chandigarh.`,
      openGraph: {
        title: `${item.brand.name} ${item.modelNumber} — ${item.category}`,
        description: `TV Spare Part: ${item.brand.name} ${item.modelNumber}. Contact Modern Electronics Chandigarh for price and availability.`,
        images: [
          {
            url: item.frontImage,
            width: 1200,
            height: 630,
            alt: `${item.brand.name} ${item.modelNumber}`,
          },
        ],
      },
    };
  } catch {
    return { title: "Spare Part Details | Modern Electronics" };
  }
}

export default async function ItemDetailPage({ params }: PageProps) {
  const { id } = await params;

<<<<<<< HEAD
  let item = null;
  let dbFailed = false;
  try {
    item = await prisma.inventoryItem.findUnique({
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
  } catch (err) {
    dbFailed = true;
    console.error(`[ItemDetailPage] Error fetching item ${id}:`, err);
  }

  if (!item && !dbFailed) notFound();

  return (
    <ItemDetailClient
      itemId={id}
      initialItem={(item as PublicInventoryItem) || null}
=======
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

  if (!item) notFound();

  return (
    <ItemDetailClient
      itemId={item.id}
      initialItem={item as PublicInventoryItem}
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
    />
  );
}
