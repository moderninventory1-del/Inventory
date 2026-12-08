// src/app/api/admin/offline-mutations/route.ts
// Protected JSON endpoint for replaying queued offline admin mutations (delete, restore, edit, not-sure)

import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { uploadImage } from "@/lib/cloudinary";
import type { OfflineActivityAction } from "@/lib/offline-db";

export const dynamic = "force-dynamic";

interface OfflineMutationBody {
  action: OfflineActivityAction;
  itemId: string;
  payload?: Record<string, unknown>;
}

const ITEM_INCLUDE = {
  brand: { select: { id: true, name: true } },
} as const;

export async function POST(req: NextRequest): Promise<NextResponse> {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as OfflineMutationBody;
    const { action, itemId, payload = {} } = body;

    if (!action || !itemId) {
      return NextResponse.json(
        { error: "Missing action or itemId" },
        { status: 400 }
      );
    }

    let updatedItem = null;

    if (action === "delete") {
      updatedItem = await prisma.inventoryItem.update({
        where: { id: itemId },
        data: { isDeleted: true, deletedAt: new Date() },
        include: ITEM_INCLUDE,
      });
    } else if (action === "restore") {
      updatedItem = await prisma.inventoryItem.update({
        where: { id: itemId },
        data: { isDeleted: false, deletedAt: null },
        include: ITEM_INCLUDE,
      });
    } else if (action === "not_sure_mark") {
      const remarks =
        typeof payload.remarks === "string" ? payload.remarks.trim() || null : null;
      const notSureAt =
        typeof payload.notSureAt === "string"
          ? new Date(payload.notSureAt)
          : new Date();
      updatedItem = await prisma.inventoryItem.update({
        where: { id: itemId },
        data: {
          isNotSure: true,
          notSureAt: Number.isNaN(notSureAt.getTime()) ? new Date() : notSureAt,
          notSureRemarks: remarks,
        },
        include: ITEM_INCLUDE,
      });
    } else if (action === "not_sure_clear") {
      updatedItem = await prisma.inventoryItem.update({
        where: { id: itemId },
        data: {
          isNotSure: false,
          notSureAt: null,
          notSureRemarks: null,
        },
        include: ITEM_INCLUDE,
      });
    } else if (action === "not_sure_resolve_sold") {
      updatedItem = await prisma.inventoryItem.update({
        where: { id: itemId },
        data: {
          isDeleted: true,
          deletedAt: new Date(),
          isNotSure: false,
          notSureAt: null,
          notSureRemarks: null,
        },
        include: ITEM_INCLUDE,
      });
    } else if (action === "not_sure_resolve_keep") {
      updatedItem = await prisma.inventoryItem.update({
        where: { id: itemId },
        data: {
          isNotSure: false,
          notSureAt: null,
          notSureRemarks: null,
        },
        include: ITEM_INCLUDE,
      });
    } else if (action === "edit") {
      const existing = await prisma.inventoryItem.findUnique({
        where: { id: itemId },
        select: { frontImage: true, backImage: true, isDeleted: true },
      });
      if (!existing) {
        return NextResponse.json({ error: "Item not found" }, { status: 404 });
      }

      const modelNumber = String(payload.modelNumber ?? "").trim().toUpperCase();
      const brandId = String(payload.brandId ?? "").trim();
      const category = String(payload.category ?? "").trim().toUpperCase();
      const boxLocation = String(payload.boxLocation ?? "").trim() || null;
      const itemNumber = String(payload.itemNumber ?? "").trim() || null;
      const description = String(payload.description ?? "").trim() || null;

      if (!modelNumber || !brandId || !category) {
        return NextResponse.json(
          { error: "Model number, brand, and category are required" },
          { status: 400 }
        );
      }

      let frontUrl = existing.frontImage;
      let backUrl: string | null = existing.backImage ?? null;

      if (typeof payload.frontImageDataUri === "string" && payload.frontImageDataUri) {
        const up = await uploadImage(payload.frontImageDataUri, "tv-inventory");
        frontUrl = up.secure_url;
      }
      if (typeof payload.backImageDataUri === "string" && payload.backImageDataUri) {
        const up = await uploadImage(payload.backImageDataUri, "tv-inventory");
        backUrl = up.secure_url;
      }
      if (payload.clearBackImage === true) {
        backUrl = null;
      }

      await prisma.category
        .upsert({
          where: { name: category },
          update: {},
          create: { name: category },
        })
        .catch(() => {});

      const shouldRestore = Boolean(payload.restore || existing.isDeleted);

      updatedItem = await prisma.inventoryItem.update({
        where: { id: itemId },
        data: {
          modelNumber,
          brandId,
          category,
          boxLocation,
          itemNumber,
          description,
          frontImage: frontUrl,
          backImage: backUrl,
          ...(shouldRestore ? { isDeleted: false, deletedAt: null } : {}),
        },
        include: ITEM_INCLUDE,
      });
    } else {
      return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
    }

    revalidatePath("/");
    revalidatePath("/admin");
    revalidatePath("/admin/inventory");
    revalidatePath(`/item/${itemId}`);
    revalidatePath(`/admin/inventory/${itemId}`);

    return NextResponse.json({ success: true, item: updatedItem });
  } catch (error) {
    console.error("[/api/admin/offline-mutations POST]", error);
    const message = error instanceof Error ? error.message : "Failed to apply mutation";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
