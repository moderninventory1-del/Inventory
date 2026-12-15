// src/app/(public)/offline/item/page.tsx
// Pre-cached static app shell used when viewing any item offline

import ItemDetailClient from "@/components/public/ItemDetailClient";

export const dynamic = "force-static";

export default function OfflineItemPage() {
  return <ItemDetailClient />;
}
