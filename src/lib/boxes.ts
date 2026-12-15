// src/lib/boxes.ts
// Intelligent box grouping & canonical name extraction for admin inventory

import { prisma } from "@/lib/prisma";
import { groupAndFormatBoxes, type BoxFilterOption } from "@/lib/box-utils";

export { normalizeBoxKey, cleanBoxCandidate, groupAndFormatBoxes } from "@/lib/box-utils";
export type { BoxFilterOption } from "@/lib/box-utils";

/**
 * Fetches all distinct box locations for a given brand and groups them intelligently.
 */
export async function getBoxesForBrand(brandId: string): Promise<BoxFilterOption[]> {
  if (!brandId) return [];

  try {
    const rawItems = await prisma.inventoryItem.findMany({
      where: {
        brandId,
        boxLocation: {
          not: null,
        },
      },
      select: {
        boxLocation: true,
      },
      distinct: ["boxLocation"],
    });

    const rawLocations = rawItems
      .map((item) => item.boxLocation)
      .filter((b): b is string => Boolean(b && b.trim()));

    return groupAndFormatBoxes(rawLocations);
  } catch (error) {
    console.error("[getBoxesForBrand] Error:", error);
    return [];
  }
}
