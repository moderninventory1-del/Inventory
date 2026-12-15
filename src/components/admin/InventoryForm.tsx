"use client";
// src/components/admin/InventoryForm.tsx
// Reusable form for adding/editing inventory items

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Loader2, Save, Tv2, Tag, Plus, Package, RotateCcw } from "lucide-react";
import ImageUpload from "./ImageUpload";
import IOSSelect from "./IOSSelect";
import { DEFAULT_CATEGORIES } from "@/types";
import type { InventoryItem } from "@/types";
import type { ActionResult } from "@/app/actions/inventory";

import { createBrand, createCategory } from "@/app/actions/inventory";
import { clearAllInventoryCaches } from "@/lib/scroll-cache";
import { applyLocalAdminEdit, enqueueOfflineActivity, getAllAdminItems } from "@/lib/offline-db";
import { getOfflineBoxesForBrand } from "@/lib/offline-search";
import { useOfflineSync } from "@/components/shared/OfflineSyncProvider";

interface InventoryFormProps {
  item?: InventoryItem;
  brands: { id: string; name: string }[];
  categories?: { id: string; name: string }[];
  action: (formData: FormData) => Promise<ActionResult | void>;
  isRestoring?: boolean;
}

export default function InventoryForm({
  item,
  brands: initialBrands,
  categories: initialCategories,
  action,
  isRestoring = false,
}: InventoryFormProps) {
  const router = useRouter();
  const { isOnline, isAdminOfflineLike, bumpAdminActivityVersion, bumpAdminSyncVersion, syncAdminNow, syncPublicNow } = useOfflineSync();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [brands, setBrands] = useState(initialBrands);
  const [isAddingBrand, setIsAddingBrand] = useState(false);
  const [newBrandName, setNewBrandName] = useState("");
  const [isSavingBrand, setIsSavingBrand] = useState(false);
  const [selectedBrandId, setSelectedBrandId] = useState(item?.brandId ?? "");

  const [categories, setCategories] = useState<{ id: string; name: string }[]>(
    initialCategories && initialCategories.length > 0
      ? initialCategories
      : DEFAULT_CATEGORIES.map((name) => ({ id: name, name }))
  );
  const [isAddingCategory, setIsAddingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [isSavingCategory, setIsSavingCategory] = useState(false);

  const [categoryId, setCategoryId] = useState(item?.category ?? "");
  const [boxLocationValue, setBoxLocationValue] = useState(item?.boxLocation ?? "");
  const [descriptionValue, setDescriptionValue] = useState(item?.description ?? "");
  const [brandBoxes, setBrandBoxes] = useState<{ key: string; name: string }[]>([]);
  const [lastEntry, setLastEntry] = useState<Record<string, string> | null>(null);
  const isEditing = !!item;

  // Load existing boxes for the selected brand (IndexedDB-first, API fallback)
  useEffect(() => {
    if (!selectedBrandId) {
      setBrandBoxes([]);
      return;
    }
    let active = true;
    getAllAdminItems()
      .then((adminItems) => {
        if (!active) return;
        if (adminItems.length > 0) {
          setBrandBoxes(getOfflineBoxesForBrand(adminItems, selectedBrandId));
          return;
        }
        if (isAdminOfflineLike || (typeof navigator !== "undefined" && !navigator.onLine)) {
          return;
        }
        return fetch(`/api/admin/boxes?brandId=${encodeURIComponent(selectedBrandId)}`)
          .then((res) => (res.ok ? res.json() : []))
          .then((data) => {
            if (active && Array.isArray(data)) {
              setBrandBoxes(data);
            }
          });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [selectedBrandId, isAdminOfflineLike]);

  useEffect(() => {
    if (!isEditing) {
      const saved = sessionStorage.getItem("inventory_last_entry");
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          if (parsed.modelNumber) parsed.modelNumber = String(parsed.modelNumber).toUpperCase();
          setLastEntry(parsed);
          if (parsed.brandId) setSelectedBrandId(parsed.brandId);
          if (parsed.boxLocation) setBoxLocationValue(parsed.boxLocation);
          if (parsed.description) setDescriptionValue(parsed.description);
        } catch (e) {
          // Ignore parse errors
        }
      }
    }
  }, [isEditing]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setIsSubmitting(true);

    let submittedEdit: {
      modelNumber: string;
      brandId: string;
      brand: { id: string; name: string };
      category: string;
      boxLocation: string | null;
      itemNumber: string | null;
      description: string | null;
      restore: boolean;
    } | null = null;

    try {
      // Clear scroll cache so newly created or edited items immediately reflect without stale cache
      clearAllInventoryCaches();

      const formData = new FormData(e.currentTarget);

      // Handle offline mode or syncing phase (for edits/restores)
      if ((typeof navigator !== "undefined" && !navigator.onLine) || (isEditing && isAdminOfflineLike)) {
        if (!isEditing || !item) {
          toast.error("Adding new items offline will be supported soon. Connect to internet to add new items.");
          setIsSubmitting(false);
          return;
        }

        const modelNumber = String(formData.get("modelNumber") ?? "").trim().toUpperCase();
        const brandId = String(formData.get("brandId") ?? "").trim();
        const category = String(formData.get("category") ?? "").trim().toUpperCase();
        const boxLocation = String(formData.get("boxLocation") ?? "").trim() || null;
        const itemNumber = String(formData.get("itemNumber") ?? "").trim() || null;
        const description = String(formData.get("description") ?? "").trim() || null;
        const frontImageDataUri = (formData.get("frontImageDataUri") as string) || undefined;
        const backImageDataUri = (formData.get("backImageDataUri") as string) || undefined;
        const clearBackImage = formData.get("clearBackImage") === "true";

        if (!modelNumber || !brandId || !category) {
          toast.error("Model number, brand, and category are required");
          setIsSubmitting(false);
          return;
        }

        const matchedBrand = brands.find((b) => b.id === brandId) || item.brand;
        const shouldRestore = Boolean(isRestoring || item.isDeleted);

        await applyLocalAdminEdit(item.id, {
          modelNumber,
          brandId,
          brand: matchedBrand,
          category,
          boxLocation,
          itemNumber,
          description,
          restore: shouldRestore,
        });

        await enqueueOfflineActivity({
          itemId: item.id,
          modelNumber,
          brandName: matchedBrand.name,
          category,
          boxLocation,
          action: shouldRestore ? "restore" : "edit",
          summary: shouldRestore
            ? `Restored & updated${boxLocation ? ` • Box: ${boxLocation}` : ""}`
            : `Edited details${boxLocation ? ` • Box: ${boxLocation}` : ""}`,
          payload: {
            modelNumber,
            brandId,
            category,
            boxLocation,
            itemNumber,
            description,
            restore: shouldRestore,
            clearBackImage,
            ...(frontImageDataUri ? { frontImageDataUri } : {}),
            ...(backImageDataUri ? { backImageDataUri } : {}),
          },
        });

        bumpAdminActivityVersion();
        toast.success(
          shouldRestore
            ? "Restored offline — queued to sync"
            : "Changes saved offline — queued to sync"
        );
        setIsSubmitting(false);
        window.location.assign("/admin/inventory");
        return;
      }

      submittedEdit =
        isEditing && item
          ? (() => {
              const targetBrandId = (formData.get("brandId") as string) || item.brandId;
              const brandObj = brands.find((b) => b.id === targetBrandId);
              return {
                modelNumber: (String(formData.get("modelNumber") ?? "").trim() || item.modelNumber).toUpperCase(),
                brandId: targetBrandId,
                brand: { id: targetBrandId, name: brandObj?.name || item.brand.name },
                category: String(formData.get("category") ?? "").trim().toUpperCase() || item.category,
                boxLocation: String(formData.get("boxLocation") ?? "").trim() || null,
                itemNumber: String(formData.get("itemNumber") ?? "").trim() || null,
                description: String(formData.get("description") ?? "").trim() || null,
                restore: Boolean(isRestoring || item.isDeleted),
              };
            })()
          : null;

      if (!isEditing) {
        // Smart defaults: inject previous text values if left empty
        if (!formData.get("modelNumber") && lastEntry?.modelNumber) {
          formData.set("modelNumber", lastEntry.modelNumber);
        }
        if (!formData.get("boxLocation") && lastEntry?.boxLocation) {
          formData.set("boxLocation", lastEntry.boxLocation);
        }
        if (!formData.get("description") && lastEntry?.description) {
          formData.set("description", lastEntry.description);
        }

        // Save entry for the next item
        const entryToSave = {
          modelNumber: String(formData.get("modelNumber") || "").trim().toUpperCase(),
          brandId: formData.get("brandId") as string,
          category: formData.get("category") as string,
          boxLocation: formData.get("boxLocation") as string,
          description: formData.get("description") as string,
        };
        sessionStorage.setItem("inventory_last_entry", JSON.stringify(entryToSave));
      }

      const result = await action(formData);

      // If action returns (not a redirect), check for errors
      if (result && !result.success) {
        toast.error(result.error);
        setIsSubmitting(false);
      } else if (isEditing && item && submittedEdit) {
        clearAllInventoryCaches();
        await applyLocalAdminEdit(item.id, submittedEdit);
        bumpAdminActivityVersion();
      }
      // Success with redirect is handled by the server action
    } catch (err) {
      // NEXT_REDIRECT throws and is expected — don't show error
      const message = err instanceof Error ? err.message : "";
      if (message.includes("NEXT_REDIRECT")) {
        clearAllInventoryCaches();
        if (isEditing && item && submittedEdit) {
          await applyLocalAdminEdit(item.id, submittedEdit).catch(() => {});
          bumpAdminActivityVersion();
        }
        void syncAdminNow(false);
        void syncPublicNow(false);
        bumpAdminSyncVersion();
      } else {
        toast.error("Something went wrong. Please try again.");
        setIsSubmitting(false);
      }
    }
  }

  async function handleAddBrand() {
    if (!newBrandName.trim()) return;
    setIsSavingBrand(true);
    try {
      const res = await createBrand(newBrandName);
      if (res.success && res.brand) {
        setBrands((prev) => [...prev, res.brand].sort((a, b) => a.name.localeCompare(b.name)));
        setSelectedBrandId(res.brand.id);
        setIsAddingBrand(false);
        setNewBrandName("");
        toast.success("Brand added");
      } else if (!res.success) {
        toast.error(res.error || "Failed to add brand");
      }
    } catch {
      toast.error("Failed to add brand");
    } finally {
      setIsSavingBrand(false);
    }
  }

  async function handleAddCategory() {
    if (!newCategoryName.trim()) return;
    setIsSavingCategory(true);
    try {
      const res = await createCategory(newCategoryName);
      if (res.success && res.category) {
        setCategories((prev) =>
          [...prev, res.category].sort((a, b) => a.name.localeCompare(b.name))
        );
        setCategoryId(res.category.name);
        setIsAddingCategory(false);
        setNewCategoryName("");
        toast.success("Category added");
      } else if (!res.success) {
        toast.error(res.error || "Failed to add category");
      }
    } catch {
      toast.error("Failed to add category");
    } finally {
      setIsSavingCategory(false);
    }
  }

  const isDeletedOrRestoring = Boolean(isRestoring || item?.isDeleted);

  return (
    <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "28px" }}>
      {!isEditing && !isOnline && (
        <div
          style={{
            padding: "12px 16px",
            borderRadius: "var(--radius-md)",
            background: "rgba(245, 158, 11, 0.1)",
            border: "1px solid rgba(245, 158, 11, 0.3)",
            color: "#b45309",
            fontSize: "13px",
            fontWeight: 600,
          }}
        >
          You are offline — adding new items is disabled until you reconnect to the internet.
        </div>
      )}
      <input type="hidden" name="restore" value={isDeletedOrRestoring ? "true" : "false"} />
      {/* Basic Info */}
      <section className="card" style={{ padding: "24px" }}>
        <h2 style={{ fontSize: "16px", fontWeight: 700, marginBottom: "20px", color: "var(--color-text-primary)", letterSpacing: "-0.015em" }}>
          Item Details
        </h2>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
            gap: "16px",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column" }}>
            <label htmlFor="brandId" className="input-label">
              Brand <span style={{ color: "var(--color-danger)" }}>*</span>
            </label>
            
            {isAddingBrand ? (
              <div style={{ display: "flex", gap: "8px" }}>
                <input
                  type="text"
                  value={newBrandName}
                  onChange={(e) => setNewBrandName(e.target.value)}
                  placeholder="New brand name"
                  className="input-field"
                  disabled={isSavingBrand}
                  autoFocus
                />
                <button
                  type="button"
                  onClick={handleAddBrand}
                  className="btn-primary"
                  disabled={isSavingBrand || !newBrandName.trim()}
                  style={{ padding: "8px 12px" }}
                >
                  {isSavingBrand ? <Loader2 size={14} className="animate-spin" /> : "Save"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsAddingBrand(false);
                    setNewBrandName("");
                  }}
                  className="btn-secondary"
                  disabled={isSavingBrand}
                  style={{ padding: "8px 12px" }}
                >
                  Cancel
                </button>
              </div>
            ) : (
              <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                <div style={{ flex: 1 }}>
                  <IOSSelect
                    id="brandId"
                    name="brandId"
                    label="Brand"
                    placeholder="Select brand…"
                    options={brands.map((brand) => ({
                      value: brand.id,
                      label: brand.name,
                    }))}
                    value={selectedBrandId}
                    onChange={(val) => setSelectedBrandId(val)}
                    required
                    disabled={isSubmitting}
                    icon={<Tv2 size={16} />}
                    onAddNew={() => setIsAddingBrand(true)}
                    addNewLabel="+ Add New Brand"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setIsAddingBrand(true)}
                  className="btn-secondary"
                  style={{
                    flexShrink: 0,
                    height: "42px",
                    padding: "0 12px",
                    fontSize: "12px",
                    fontWeight: 600,
                    borderRadius: "10px",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px",
                  }}
                  title="Add New Brand"
                >
                  <Plus size={14} />
                  <span>New</span>
                </button>
              </div>
            )}
          </div>

          <div>
            <label htmlFor="modelNumber" className="input-label">
              Model Number <span style={{ color: "var(--color-danger)" }}>*</span>
            </label>
            <input
              id="modelNumber"
              name="modelNumber"
              type="text"
              className="input-field"
              placeholder={!isEditing && lastEntry?.modelNumber ? `Leave empty to use: ${lastEntry.modelNumber.toUpperCase()}` : "e.g. UA55NU7100"}
              defaultValue={(item?.modelNumber ?? "").toUpperCase()}
              required={isEditing || !lastEntry?.modelNumber}
              disabled={isSubmitting}
              autoCapitalize="characters"
              onChange={(e) => {
                const start = e.currentTarget.selectionStart;
                const end = e.currentTarget.selectionEnd;
                const upper = e.currentTarget.value.toUpperCase();
                if (e.currentTarget.value !== upper) {
                  e.currentTarget.value = upper;
                  if (start !== null && end !== null) {
                    e.currentTarget.setSelectionRange(start, end);
                  }
                }
              }}
              style={{
                fontFamily: "var(--font-mono)",
                fontWeight: 700,
                letterSpacing: "0.02em",
                textTransform: "uppercase",
              }}
            />
          </div>

          <div style={{ display: "flex", flexDirection: "column" }}>
            <label htmlFor="category" className="input-label">
              Category <span style={{ color: "var(--color-danger)" }}>*</span>
            </label>

            {isAddingCategory ? (
              <div style={{ display: "flex", gap: "8px" }}>
                <input
                  type="text"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder="New category name"
                  className="input-field"
                  disabled={isSavingCategory}
                  autoFocus
                />
                <button
                  type="button"
                  onClick={handleAddCategory}
                  className="btn-primary"
                  disabled={isSavingCategory || !newCategoryName.trim()}
                  style={{ padding: "8px 12px" }}
                >
                  {isSavingCategory ? <Loader2 size={14} className="animate-spin" /> : "Save"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsAddingCategory(false);
                    setNewCategoryName("");
                  }}
                  className="btn-secondary"
                  disabled={isSavingCategory}
                  style={{ padding: "8px 12px" }}
                >
                  Cancel
                </button>
              </div>
            ) : (
              <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                <div style={{ flex: 1 }}>
                  <IOSSelect
                    id="category"
                    name="category"
                    label="Category"
                    placeholder="Select category…"
                    options={categories.map((cat) => ({
                      value: cat.name,
                      label: cat.name,
                    }))}
                    value={categoryId}
                    onChange={(val) => setCategoryId(val)}
                    required
                    disabled={isSubmitting}
                    icon={<Tag size={16} />}
                    onAddNew={() => setIsAddingCategory(true)}
                    addNewLabel="+ Add New Category"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setIsAddingCategory(true)}
                  className="btn-secondary"
                  style={{
                    flexShrink: 0,
                    height: "42px",
                    padding: "0 12px",
                    fontSize: "12px",
                    fontWeight: 600,
                    borderRadius: "10px",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px",
                  }}
                  title="Add New Category"
                >
                  <Plus size={14} />
                  <span>New</span>
                </button>
              </div>
            )}
          </div>

          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
              <label htmlFor="boxLocation" className="input-label" style={{ marginBottom: 0 }}>
                Box Location
              </label>
              {brandBoxes.length > 0 && (
                <span style={{ fontSize: "11px", color: "var(--color-text-muted)", fontWeight: 500 }}>
                  {brandBoxes.length} {brandBoxes.length === 1 ? "existing box" : "existing boxes"}
                </span>
              )}
            </div>
            <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
              <input
                id="boxLocation"
                name="boxLocation"
                type="text"
                className="input-field"
                placeholder={!isEditing && lastEntry?.boxLocation ? `Leave empty to use: ${lastEntry.boxLocation}` : "e.g. Shelf A3, Box 12"}
                value={boxLocationValue}
                onChange={(e) => setBoxLocationValue(e.target.value)}
                disabled={isSubmitting}
                style={{ flex: 1 }}
              />
              {brandBoxes.length > 0 && (
                <div style={{ width: "160px", flexShrink: 0 }}>
                  <IOSSelect
                    name="_boxLocationHelper"
                    label="Box"
                    placeholder="Pick box…"
                    options={brandBoxes.map((b) => ({ value: b.name, label: b.name }))}
                    value={brandBoxes.some((b) => b.name === boxLocationValue) ? boxLocationValue : ""}
                    onChange={(val) => setBoxLocationValue(val)}
                    disabled={isSubmitting}
                    icon={<Package size={14} />}
                  />
                </div>
              )}
            </div>
          </div>
        </div>

        <div style={{ marginTop: "16px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
            <label htmlFor="itemNumber" className="input-label" style={{ marginBottom: 0 }}>
              Item ID <span style={{ fontWeight: 500, fontSize: "12px", color: "var(--color-text-muted)" }}>(Optional · Admin only)</span>
            </label>
          </div>
          <input
            id="itemNumber"
            name="itemNumber"
            type="text"
            className="input-field font-mono-tech"
            placeholder="e.g., ITM-1042"
            defaultValue={item?.itemNumber ?? ""}
            disabled={isSubmitting}
          />
        </div>

        <div style={{ marginTop: "16px" }}>
          <label htmlFor="description" className="input-label">
            Description
          </label>
          <textarea
            id="description"
            name="description"
            className="input-field"
            placeholder="Condition, defects, notes…"
            value={descriptionValue}
            onChange={(e) => setDescriptionValue(e.target.value)}
            disabled={isSubmitting}
            rows={4}
            style={{ resize: "vertical", lineHeight: 1.6 }}
          />
        </div>
      </section>

      {/* Images */}
      <section className="card" style={{ padding: "24px" }}>
        <h2 style={{ fontSize: "16px", fontWeight: 700, marginBottom: "20px", color: "var(--color-text-primary)", letterSpacing: "-0.015em" }}>
          Images
        </h2>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
            gap: "20px",
          }}
        >
          <ImageUpload
            label="Front Image"
            fieldName="frontImageDataUri"
            existingUrl={item?.frontImage}
            required={!isEditing}
          />
          <ImageUpload
            label="Back Image (optional)"
            fieldName="backImageDataUri"
            existingUrl={item?.backImage ?? undefined}
          />
        </div>
      </section>

      {/* Actions */}
      <div className="form-actions-row">
        <button
          type="submit"
          className="btn-primary form-submit-btn"
          disabled={isSubmitting || (!isEditing && !isOnline)}
          style={
            !isEditing && !isOnline
              ? {
                  background: "var(--color-bg-surface)",
                  color: "var(--color-text-muted)",
                  border: "1px solid var(--color-border)",
                  boxShadow: "none",
                  opacity: 0.6,
                  cursor: "not-allowed",
                }
              : isDeletedOrRestoring
              ? {
                  background: "linear-gradient(135deg, #16a34a 0%, #15803d 100%)",
                  boxShadow: "0 2px 10px rgba(22, 163, 74, 0.3)",
                }
              : undefined
          }
        >
          {isSubmitting ? (
            <>
              <Loader2 size={15} className="animate-spin" />
              {isDeletedOrRestoring
                ? "Restoring…"
                : isEditing
                ? "Saving…"
                : "Adding…"}
            </>
          ) : (
            <>
              {isDeletedOrRestoring ? (
                <>
                  <RotateCcw size={15} strokeWidth={2.4} />
                  <span>Save & Restore to Inventory</span>
                </>
              ) : (
                <>
                  <Save size={15} />
                  <span>{isEditing ? "Save Changes" : "Add Item"}</span>
                </>
              )}
            </>
          )}
        </button>

        <button
          type="button"
          className="btn-secondary form-cancel-btn"
          disabled={isSubmitting}
          onClick={() => router.back()}
        >
          Cancel
        </button>
      </div>

      <style>{`
        .form-actions-row {
          display: flex;
          gap: 12px;
          flex-wrap: wrap;
          padding-top: 8px;
          padding-bottom: calc(56px + env(safe-area-inset-bottom, 20px));
        }

        .form-submit-btn {
          min-width: 150px;
          height: 44px;
          font-weight: 600;
        }

        .form-cancel-btn {
          height: 44px;
          font-weight: 500;
        }

        @media (max-width: 640px) {
          .form-actions-row {
            flex-direction: column;
            width: 100%;
          }
          .form-submit-btn,
          .form-cancel-btn {
            width: 100%;
            justify-content: center;
            height: 48px;
            font-size: 15px;
          }
        }
      `}</style>
    </form>
  );
}
