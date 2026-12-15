// src/app/(public)/item-view/page.tsx
// Pre-cached static route for viewing any spare part offline via ?id=<itemId>

import { Suspense } from "react";
import ItemDetailClient from "@/components/public/ItemDetailClient";
import ItemDetailLoading from "@/app/(public)/item/[id]/loading";

export const dynamic = "force-static";

export default function ItemViewPage() {
  return (
    <Suspense fallback={<ItemDetailLoading />}>
      <ItemDetailClient />
    </Suspense>
  );
}
