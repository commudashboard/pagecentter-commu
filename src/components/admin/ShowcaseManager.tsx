"use client";

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type Dispatch,
  type DragEvent,
  type FormEvent,
  type SetStateAction,
} from "react";
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Eye,
  EyeOff,
  ImagePlus,
  Loader2,
  Pencil,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { MAX_UPLOAD_BYTES } from "@/lib/security/upload-constants";
import { ConfirmDialog } from "./ConfirmDialog";
import {
  extractApiError,
  formatFileSize,
  getShowcaseSideMap,
  moveItemOrder,
  reorderItemsByIds,
  validateClientImageFile,
  type ShowcaseItemDto,
} from "./helpers";

interface ShowcaseManagerProps {
  items: ShowcaseItemDto[];
  onItemsChange: Dispatch<SetStateAction<ShowcaseItemDto[]>>;
  onNotify: (tone: "success" | "error", message: string) => void;
  onUnauthorized: () => void;
}

const CATEGORY_PRESETS = [
  "Operations",
  "Infrastructure",
  "Team & Automation",
  "General",
] as const;

export function ShowcaseManager({
  items,
  onItemsChange,
  onNotify,
  onUnauthorized,
}: ShowcaseManagerProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [caption, setCaption] = useState("");
  const [category, setCategory] = useState("Operations");
  const [isVisible, setIsVisible] = useState(true);
  const [uploading, setUploading] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editCaption, setEditCaption] = useState("");
  const [editCategory, setEditCategory] = useState("");
  const [editVisible, setEditVisible] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [reordering, setReordering] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ShowcaseItemDto | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const sideMap = getShowcaseSideMap(items);

  function resetSelectedFile() {
    setSelectedFile(null);
    setPreviewUrl(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  function handlePickedFile(file: File | null) {
    if (!file) {
      return;
    }

    const validation = validateClientImageFile(file);
    if (!validation.ok) {
      resetSelectedFile();
      setFileError(validation.message);
      onNotify("error", validation.message);
      return;
    }

    setFileError(null);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  }

  function handleFileInputChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    handlePickedFile(file);
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(true);
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0] ?? null;
    handlePickedFile(file);
  }

  async function handleUploadSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (uploading) {
      return;
    }

    if (!selectedFile) {
      const msg = "กรุณาเลือกรูปภาพผลงานที่ต้องการอัปโหลด";
      setFileError(msg);
      onNotify("error", msg);
      return;
    }

    const clientCheck = validateClientImageFile(selectedFile);
    if (!clientCheck.ok) {
      setFileError(clientCheck.message);
      onNotify("error", clientCheck.message);
      return;
    }

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setFileError("กรุณากรอกชื่อผลงาน");
      onNotify("error", "กรุณากรอกชื่อผลงาน");
      return;
    }

    setUploading(true);
    setFileError(null);

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      formData.append("title", trimmedTitle);
      formData.append("caption", caption.trim());
      formData.append("category", category.trim() || "General");
      formData.append("isVisible", String(isVisible));

      const response = await fetch("/api/admin/showcase", {
        method: "POST",
        body: formData,
      });

      if (response.status === 401) {
        onUnauthorized();
        return;
      }

      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const errorText = extractApiError(
          payload,
          "ไม่สามารถอัปโหลดรูปภาพได้ กรุณาลองใหม่อีกครั้ง",
        );
        setFileError(errorText);
        onNotify("error", errorText);
        return;
      }

      if (
        typeof payload === "object" &&
        payload !== null &&
        "item" in payload
      ) {
        const created = (payload as { item: ShowcaseItemDto }).item;
        onItemsChange((prev) => [...prev, created]);
      }

      resetSelectedFile();
      setTitle("");
      setCaption("");
      setCategory("Operations");
      setIsVisible(true);
      onNotify("success", "อัปโหลดและเพิ่มรูปผลงานใหม่เรียบร้อยแล้ว");
    } catch {
      const msg = "เกิดข้อผิดพลาดระหว่างอัปโหลด กรุณาลองใหม่อีกครั้ง";
      setFileError(msg);
      onNotify("error", msg);
    } finally {
      setUploading(false);
    }
  }

  function startEditing(item: ShowcaseItemDto) {
    setEditingId(item.id);
    setEditTitle(item.title);
    setEditCaption(item.caption);
    setEditCategory(item.category);
    setEditVisible(item.isVisible);
  }

  function cancelEditing() {
    setEditingId(null);
  }

  async function saveEdit(itemId: string) {
    const trimmedTitle = editTitle.trim();
    const trimmedCategory = editCategory.trim();

    if (!trimmedTitle) {
      onNotify("error", "กรุณากรอกชื่อผลงาน");
      return;
    }
    if (!trimmedCategory) {
      onNotify("error", "กรุณาระบุหมวดหมู่");
      return;
    }

    setBusyId(itemId);
    try {
      const response = await fetch(`/api/admin/showcase/${itemId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: trimmedTitle,
          caption: editCaption.trim(),
          category: trimmedCategory,
          isVisible: editVisible,
        }),
      });

      if (response.status === 401) {
        onUnauthorized();
        return;
      }

      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        onNotify(
          "error",
          extractApiError(payload, "ไม่สามารถบันทึกการแก้ไขผลงานได้"),
        );
        return;
      }

      if (
        typeof payload === "object" &&
        payload !== null &&
        "item" in payload
      ) {
        const updated = (payload as { item: ShowcaseItemDto }).item;
        onItemsChange((prev) =>
          prev.map((entry) => (entry.id === itemId ? updated : entry)),
        );
      }

      setEditingId(null);
      onNotify("success", "บันทึกการแก้ไขข้อมูลผลงานเรียบร้อยแล้ว");
    } catch {
      onNotify("error", "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อบันทึกข้อมูลได้");
    } finally {
      setBusyId(null);
    }
  }

  async function toggleVisibility(item: ShowcaseItemDto) {
    setBusyId(item.id);
    try {
      const response = await fetch(`/api/admin/showcase/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isVisible: !item.isVisible }),
      });

      if (response.status === 401) {
        onUnauthorized();
        return;
      }

      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        onNotify(
          "error",
          extractApiError(payload, "ไม่สามารถเปลี่ยนสถานะการแสดงผลได้"),
        );
        return;
      }

      if (
        typeof payload === "object" &&
        payload !== null &&
        "item" in payload
      ) {
        const updated = (payload as { item: ShowcaseItemDto }).item;
        onItemsChange((prev) =>
          prev.map((entry) => (entry.id === item.id ? updated : entry)),
        );
        onNotify(
          "success",
          updated.isVisible
            ? "เปิดแสดงรูปผลงานบนหน้าเว็บแล้ว"
            : "ซ่อนรูปผลงานจากหน้าเว็บชั่วคราวแล้ว",
        );
      }
    } catch {
      onNotify("error", "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้");
    } finally {
      setBusyId(null);
    }
  }

  async function handleMove(id: string, direction: "up" | "down") {
    if (reordering || busyId !== null) {
      return;
    }

    const previousIds = items.map((entry) => entry.id);
    const nextOrder = moveItemOrder(items, id, direction);
    const nextIds = nextOrder.map((entry) => entry.id);
    if (nextIds.every((entryId, idx) => entryId === previousIds[idx])) {
      return;
    }

    setReordering(true);
    onItemsChange((prev) => reorderItemsByIds(prev, nextIds));

    try {
      const response = await fetch("/api/admin/showcase/reorder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: nextIds }),
      });

      if (response.status === 401) {
        onUnauthorized();
        return;
      }

      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        onItemsChange((prev) => reorderItemsByIds(prev, previousIds));
        onNotify(
          "error",
          extractApiError(payload, "ไม่สามารถจัดลำดับผลงานได้"),
        );
        return;
      }

      if (
        typeof payload === "object" &&
        payload !== null &&
        "items" in payload &&
        Array.isArray((payload as { items: unknown }).items)
      ) {
        const serverItems = (payload as { items: ShowcaseItemDto[] }).items;
        const serverIds = serverItems.map((entry) => entry.id);
        const sortById = new Map(
          serverItems.map((entry) => [entry.id, entry.sortOrder]),
        );
        onItemsChange((prev) =>
          reorderItemsByIds(prev, serverIds).map((entry) => {
            const sortOrder = sortById.get(entry.id);
            return sortOrder !== undefined ? { ...entry, sortOrder } : entry;
          }),
        );
      }
      onNotify("success", "อัปเดตลำดับการแสดงผลสลับซ้าย/ขวาเรียบร้อยแล้ว");
    } catch {
      onItemsChange((prev) => reorderItemsByIds(prev, previousIds));
      onNotify("error", "ไม่สามารถบันทึกลำดับใหม่ได้ กรุณาลองอีกครั้ง");
    } finally {
      setReordering(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget || deleting) {
      return;
    }

    const target = deleteTarget;
    setDeleting(true);

    try {
      const response = await fetch(`/api/admin/showcase/${target.id}`, {
        method: "DELETE",
      });

      if (response.status === 401) {
        onUnauthorized();
        return;
      }

      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        onNotify(
          "error",
          extractApiError(payload, "ไม่สามารถลบรายการผลงานได้"),
        );
        return;
      }

      onItemsChange((prev) => prev.filter((entry) => entry.id !== target.id));
      if (editingId === target.id) {
        setEditingId(null);
      }
      setDeleteTarget(null);
      onNotify("success", `ลบ "${target.title}" เรียบร้อยแล้ว`);
    } catch {
      onNotify("error", "เกิดข้อผิดพลาดระหว่างลบข้อมูล กรุณาลองใหม่อีกครั้ง");
    } finally {
      setDeleting(false);
    }
  }

  const maxMb = Math.round(MAX_UPLOAD_BYTES / (1024 * 1024));

  return (
    <div className="space-y-8">
      {/* Upload Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              อัปโหลดรูปภาพผลงานทีมใหม่
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              รองรับเฉพาะไฟล์ JPG, PNG หรือ WebP ขนาดไม่เกิน {maxMb} MB (ไม่อนุญาตไฟล์ SVG)
            </p>
          </div>
          <span className="rounded-full bg-cyan-50 px-3 py-1 text-xs font-medium text-cyan-800 ring-1 ring-cyan-200">
            สูงสุด {maxMb} MB / รูป
          </span>
        </div>

        <form onSubmit={handleUploadSubmit} className="space-y-5" noValidate>
          {fileError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
                aria-hidden="true"
              />
              <span>{fileError}</span>
            </div>
          )}

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Dropzone / Preview */}
            <div className="lg:col-span-5">
              <input
                ref={fileInputRef}
                id="showcase-file-input"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileInputChange}
                className="sr-only"
              />

              {previewUrl && selectedFile ? (
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
                  <div className="relative aspect-video w-full bg-slate-900/5">
                    {/* Standard <img> used intentionally for client blob: previews without Next Image domain restrictions */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={previewUrl}
                      alt={selectedFile.name}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-slate-200 bg-white px-4 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {selectedFile.name}
                      </p>
                      <p className="text-xs text-slate-500">
                        {formatFileSize(selectedFile.size)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        เปลี่ยนรูป
                      </button>
                      <button
                        type="button"
                        onClick={resetSelectedFile}
                        aria-label="ล้างรูปที่เลือก"
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  role="button"
                  tabIndex={0}
                  aria-label="คลิกหรือลากไฟล์รูปภาพมาวางเพื่ออัปโหลด"
                  className={`flex h-full min-h-[210px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${
                    isDragging
                      ? "border-cyan-500 bg-cyan-50/70"
                      : "border-slate-300 bg-slate-50/70 hover:border-cyan-500 hover:bg-cyan-50/30"
                  }`}
                >
                  <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-cyan-600 shadow-xs ring-1 ring-slate-200">
                    <ImagePlus className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <p className="text-sm font-semibold text-slate-800">
                    คลิกเพื่อเลือกไฟล์ หรือลากรูปภาพมาวางที่นี่
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    JPG, PNG, WebP · ขนาดไม่เกิน {maxMb} MB
                  </p>
                </div>
              )}
            </div>

            {/* Metadata Fields */}
            <div className="space-y-4 lg:col-span-7">
              <div className="space-y-1.5">
                <label
                  htmlFor="showcase-title"
                  className="block text-sm font-medium text-slate-700"
                >
                  ชื่อผลงาน <span className="text-rose-600">*</span>
                </label>
                <input
                  id="showcase-title"
                  type="text"
                  maxLength={120}
                  required
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="เช่น ศูนย์ควบคุมการสื่อสารประจำห้องประชุมใหญ่"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-cyan-600 focus:outline-none focus:ring-2 focus:ring-cyan-600/20"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="showcase-caption"
                  className="block text-sm font-medium text-slate-700"
                >
                  คำอธิบายผลงาน
                </label>
                <textarea
                  id="showcase-caption"
                  rows={3}
                  maxLength={500}
                  value={caption}
                  onChange={(event) => setCaption(event.target.value)}
                  placeholder="รายละเอียดกิจกรรม ภารกิจ หรือความสำเร็จของทีม..."
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-cyan-600 focus:outline-none focus:ring-2 focus:ring-cyan-600/20"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="showcase-category"
                    className="block text-sm font-medium text-slate-700"
                  >
                    หมวดหมู่ (Tag)
                  </label>
                  <input
                    id="showcase-category"
                    type="text"
                    maxLength={60}
                    value={category}
                    onChange={(event) => setCategory(event.target.value)}
                    placeholder="Operations"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-cyan-600 focus:outline-none focus:ring-2 focus:ring-cyan-600/20"
                  />
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {CATEGORY_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setCategory(preset)}
                        className={`rounded-md px-2 py-0.5 text-xs transition-colors ${
                          category === preset
                            ? "bg-slate-800 text-white"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-start pt-6">
                  <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={isVisible}
                      onChange={(event) => setIsVisible(event.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-cyan-600 focus:ring-cyan-600"
                    />
                    แสดงบนหน้าเว็บทันที
                  </label>
                </div>
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={uploading}
                  className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400"
                >
                  {uploading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      กำลังอัปโหลด...
                    </>
                  ) : (
                    <>
                      <Upload className="h-4 w-4" aria-hidden="true" />
                      อัปโหลดและบันทึกผลงาน
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </form>
      </section>

      {/* Gallery List */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              รายการรูปผลงานทั้งหมด ({items.length})
            </h2>
            <p className="mt-0.5 text-sm text-slate-600">
              รายการที่เปิดแสดงผลจะจัดวางสลับแอนิเมชันบนหน้าเว็บจริงตามป้าย{" "}
              <span className="font-semibold text-cyan-700">ฝั่งซ้าย (คี่)</span>{" "}
              และ{" "}
              <span className="font-semibold text-indigo-700">ฝั่งขวา (คู่)</span>
            </p>
          </div>
        </div>

        {items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
            ยังไม่มีรายการรูปผลงาน กรุณาอัปโหลดรูปภาพใหม่จากแบบฟอร์มด้านบน
          </div>
        ) : (
          <div className="space-y-4">
            {items.map((item, index) => {
              const sideInfo = sideMap[item.id];
              const isEditing = editingId === item.id;
              const isBusy = busyId === item.id;

              return (
                <article
                  key={item.id}
                  className={`overflow-hidden rounded-2xl border bg-white shadow-2xs transition-colors ${
                    item.isVisible
                      ? "border-slate-200"
                      : "border-slate-200/80 bg-slate-50/70"
                  }`}
                >
                  <div className="grid gap-5 p-5 md:grid-cols-12">
                    {/* Thumbnail */}
                    <div className="md:col-span-4 lg:col-span-3">
                      <div className="relative aspect-video overflow-hidden rounded-xl border border-slate-200 bg-slate-900/5">
                        {/* Standard <img> supports /placeholders/*.svg, /api/uploads/*, and Vercel Blob URLs cleanly */}
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          className={`h-full w-full object-cover ${
                            item.isVisible ? "" : "opacity-60 grayscale-[35%]"
                          }`}
                        />
                      </div>
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-1 text-xs text-slate-500">
                        <span>ลำดับจัดเก็บ #{index + 1}</span>
                        <span>
                          {item.storageKey ? "รูปอัปโหลด" : "ภาพตัวอย่างระบบ"}
                        </span>
                      </div>
                    </div>

                    {/* Details or Inline Edit */}
                    <div className="flex flex-col justify-between gap-4 md:col-span-8 lg:col-span-9">
                      {isEditing ? (
                        <div className="space-y-3">
                          <div className="grid gap-3 sm:grid-cols-2">
                            <div>
                              <label
                                htmlFor={`edit-showcase-title-${item.id}`}
                                className="mb-1 block text-xs font-medium text-slate-700"
                              >
                                ชื่อผลงาน
                              </label>
                              <input
                                id={`edit-showcase-title-${item.id}`}
                                type="text"
                                maxLength={120}
                                value={editTitle}
                                onChange={(e) => setEditTitle(e.target.value)}
                                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-cyan-600 focus:outline-none focus:ring-2 focus:ring-cyan-600/20"
                              />
                            </div>
                            <div>
                              <label
                                htmlFor={`edit-showcase-category-${item.id}`}
                                className="mb-1 block text-xs font-medium text-slate-700"
                              >
                                หมวดหมู่
                              </label>
                              <input
                                id={`edit-showcase-category-${item.id}`}
                                type="text"
                                maxLength={60}
                                value={editCategory}
                                onChange={(e) => setEditCategory(e.target.value)}
                                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-cyan-600 focus:outline-none focus:ring-2 focus:ring-cyan-600/20"
                              />
                            </div>
                          </div>
                          <div>
                            <label
                              htmlFor={`edit-showcase-caption-${item.id}`}
                              className="mb-1 block text-xs font-medium text-slate-700"
                            >
                              คำอธิบาย
                            </label>
                            <textarea
                              id={`edit-showcase-caption-${item.id}`}
                              rows={2}
                              maxLength={500}
                              value={editCaption}
                              onChange={(e) => setEditCaption(e.target.value)}
                              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-cyan-600 focus:outline-none focus:ring-2 focus:ring-cyan-600/20"
                            />
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                              <input
                                type="checkbox"
                                checked={editVisible}
                                onChange={(e) => setEditVisible(e.target.checked)}
                                className="h-4 w-4 rounded border-slate-300 text-cyan-600"
                              />
                              แสดงบนหน้าเว็บ
                            </label>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={cancelEditing}
                                disabled={isBusy}
                                className="rounded-xl border border-slate-300 bg-white px-3.5 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                              >
                                ยกเลิก
                              </button>
                              <button
                                type="button"
                                onClick={() => saveEdit(item.id)}
                                disabled={isBusy}
                                className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-600 px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-cyan-700 disabled:opacity-60"
                              >
                                {isBusy ? (
                                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                                ) : (
                                  <Check className="h-4 w-4" aria-hidden="true" />
                                )}
                                บันทึกการแก้ไข
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="space-y-2">
                            <div className="flex flex-wrap items-center gap-2">
                              {sideInfo ? (
                                <span
                                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${
                                    sideInfo.side === "left"
                                      ? "bg-cyan-50 text-cyan-800 ring-cyan-200"
                                      : "bg-indigo-50 text-indigo-800 ring-indigo-200"
                                  }`}
                                >
                                  {sideInfo.side === "left" ? (
                                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                                  ) : (
                                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                                  )}
                                  แถวที่ {sideInfo.visiblePosition} · {sideInfo.label}
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded-full bg-slate-200/80 px-2.5 py-1 text-xs font-medium text-slate-700">
                                  <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                                  ซ่อนอยู่บนหน้าเว็บ
                                </span>
                              )}

                              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                                {item.category}
                              </span>
                            </div>

                            <h3 className="text-base font-semibold text-slate-900">
                              {item.title}
                            </h3>
                            <p className="text-sm leading-relaxed text-slate-600">
                              {item.caption || "— ไม่มีคำอธิบายเพิ่มเติม —"}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleMove(item.id, "up")}
                                disabled={index === 0 || reordering || isBusy}
                                title="เลื่อนขึ้น"
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                                เลื่อนขึ้น
                              </button>
                              <button
                                type="button"
                                onClick={() => handleMove(item.id, "down")}
                                disabled={
                                  index === items.length - 1 || reordering || isBusy
                                }
                                title="เลื่อนลง"
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                                เลื่อนลง
                              </button>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => toggleVisibility(item)}
                                disabled={isBusy || reordering}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                              >
                                {item.isVisible ? (
                                  <>
                                    <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                                    ซ่อน
                                  </>
                                ) : (
                                  <>
                                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                                    แสดงผล
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => startEditing(item)}
                                disabled={isBusy || reordering}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                              >
                                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                แก้ไข
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(item)}
                                disabled={isBusy || reordering}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                ลบ
                              </button>
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="ยืนยันการลบรูปภาพผลงาน"
        description={
          deleteTarget
            ? `ต้องการลบผลงาน "${deleteTarget.title}" ออกจากระบบใช่หรือไม่? ${
                deleteTarget.storageKey
                  ? "ไฟล์รูปภาพที่อัปโหลดไว้จะถูกลบออกจากพื้นที่จัดเก็บด้วย"
                  : "รายการนี้จะถูกลบออกจากหน้าพอร์ทัลทันที"
              }`
            : ""
        }
        confirmLabel="ลบรายการผลงาน"
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => {
          if (!deleting) {
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
}
