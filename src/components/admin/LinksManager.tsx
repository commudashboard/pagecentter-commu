"use client";

import {
  useState,
  type Dispatch,
  type FormEvent,
  type SetStateAction,
} from "react";
import {
  ArrowDown,
  ArrowUp,
  CalendarClock,
  Check,
  ExternalLink,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FolderKanban,
  Globe,
  Loader2,
  MessageSquare,
  MonitorCog,
  Pencil,
  Plus,
  Radio,
  Trash2,
  Wrench,
} from "lucide-react";
import { safeUrlSchema, type AllowedIconKey } from "@/lib/security/validation";
import { ConfirmDialog } from "./ConfirmDialog";
import {
  extractApiError,
  LINK_ICON_OPTIONS,
  moveItemOrder,
  reorderItemsByIds,
  type ProjectLinkDto,
} from "./helpers";

interface LinksManagerProps {
  links: ProjectLinkDto[];
  onLinksChange: Dispatch<SetStateAction<ProjectLinkDto[]>>;
  onNotify: (tone: "success" | "error", message: string) => void;
  onUnauthorized: () => void;
}

function LinkIconGlyph({
  iconKey,
  className = "h-4 w-4",
}: {
  iconKey: string;
  className?: string;
}) {
  switch (iconKey) {
    case "CalendarClock":
      return <CalendarClock className={className} aria-hidden="true" />;
    case "MonitorCog":
      return <MonitorCog className={className} aria-hidden="true" />;
    case "Radio":
      return <Radio className={className} aria-hidden="true" />;
    case "Wrench":
      return <Wrench className={className} aria-hidden="true" />;
    case "FileSpreadsheet":
      return <FileSpreadsheet className={className} aria-hidden="true" />;
    case "MessageSquare":
      return <MessageSquare className={className} aria-hidden="true" />;
    case "FolderKanban":
      return <FolderKanban className={className} aria-hidden="true" />;
    case "Globe":
    default:
      return <Globe className={className} aria-hidden="true" />;
  }
}

function IconPicker({
  value,
  onChange,
}: {
  value: AllowedIconKey;
  onChange: (key: AllowedIconKey) => void;
}) {
  return (
    <div
      role="group"
      aria-label="เลือกไอคอน"
      className="grid grid-cols-2 gap-2 sm:grid-cols-4"
    >
      {LINK_ICON_OPTIONS.map((opt) => {
        const selected = value === opt.key;
        return (
          <button
            key={opt.key}
            type="button"
            onClick={() => onChange(opt.key)}
            aria-pressed={selected}
            className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-medium transition-colors ${
              selected
                ? "border-cyan-600 bg-cyan-50 text-cyan-900 ring-1 ring-cyan-600/30"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            <span
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                selected
                  ? "bg-cyan-600 text-white"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              <LinkIconGlyph iconKey={opt.key} className="h-4 w-4" />
            </span>
            <span className="truncate">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function LinksManager({
  links,
  onLinksChange,
  onNotify,
  onUnauthorized,
}: LinksManagerProps) {
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [description, setDescription] = useState("");
  const [iconKey, setIconKey] = useState<AllowedIconKey>("Globe");
  const [badgeText, setBadgeText] = useState("");
  const [isVisible, setIsVisible] = useState(true);
  const [openInNewTab, setOpenInNewTab] = useState(true);
  const [creating, setCreating] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editUrl, setEditUrl] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editIconKey, setEditIconKey] = useState<AllowedIconKey>("Globe");
  const [editBadgeText, setEditBadgeText] = useState("");
  const [editVisible, setEditVisible] = useState(true);
  const [editNewTab, setEditNewTab] = useState(true);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [reordering, setReordering] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ProjectLinkDto | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function handleCreateSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (creating) {
      return;
    }

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      onNotify("error", "กรุณากรอกชื่อระบบงานหรือลิงก์โปรเจกต์");
      return;
    }

    const urlValidation = safeUrlSchema.safeParse(url);
    if (!urlValidation.success) {
      onNotify(
        "error",
        urlValidation.error.issues[0]?.message ?? "รูปแบบ URL ไม่ถูกต้อง",
      );
      return;
    }

    setCreating(true);
    try {
      const response = await fetch("/api/admin/links", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: trimmedTitle,
          description: description.trim(),
          url: urlValidation.data,
          iconKey,
          badgeText: badgeText.trim() || null,
          isVisible,
          openInNewTab,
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
          extractApiError(payload, "ไม่สามารถเพิ่มลิงก์โปรเจกต์ได้"),
        );
        return;
      }

      if (
        typeof payload === "object" &&
        payload !== null &&
        "link" in payload
      ) {
        const created = (payload as { link: ProjectLinkDto }).link;
        onLinksChange((prev) => [...prev, created]);
      }

      setTitle("");
      setUrl("");
      setDescription("");
      setIconKey("Globe");
      setBadgeText("");
      setIsVisible(true);
      setOpenInNewTab(true);
      onNotify("success", "เพิ่มการ์ดลิงก์โปรเจกต์เรียบร้อยแล้ว");
    } catch {
      onNotify("error", "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อบันทึกลิงก์ได้");
    } finally {
      setCreating(false);
    }
  }

  function startEditing(link: ProjectLinkDto) {
    setEditingId(link.id);
    setEditTitle(link.title);
    setEditUrl(link.url);
    setEditDescription(link.description);
    const matchedIcon = LINK_ICON_OPTIONS.find(
      (opt) => opt.key === link.iconKey,
    );
    setEditIconKey(matchedIcon ? matchedIcon.key : "Globe");
    setEditBadgeText(link.badgeText ?? "");
    setEditVisible(link.isVisible);
    setEditNewTab(link.openInNewTab);
  }

  async function saveEdit(linkId: string) {
    const trimmedTitle = editTitle.trim();
    if (!trimmedTitle) {
      onNotify("error", "กรุณากรอกชื่อระบบงาน");
      return;
    }

    const urlValidation = safeUrlSchema.safeParse(editUrl);
    if (!urlValidation.success) {
      onNotify(
        "error",
        urlValidation.error.issues[0]?.message ?? "รูปแบบ URL ไม่ถูกต้อง",
      );
      return;
    }

    setBusyId(linkId);
    try {
      const response = await fetch(`/api/admin/links/${linkId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: trimmedTitle,
          description: editDescription.trim(),
          url: urlValidation.data,
          iconKey: editIconKey,
          badgeText: editBadgeText.trim() || null,
          isVisible: editVisible,
          openInNewTab: editNewTab,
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
          extractApiError(payload, "ไม่สามารถบันทึกการแก้ไขลิงก์ได้"),
        );
        return;
      }

      if (
        typeof payload === "object" &&
        payload !== null &&
        "link" in payload
      ) {
        const updated = (payload as { link: ProjectLinkDto }).link;
        onLinksChange((prev) =>
          prev.map((entry) => (entry.id === linkId ? updated : entry)),
        );
      }

      setEditingId(null);
      onNotify("success", "บันทึกการแก้ไขลิงก์โปรเจกต์เรียบร้อยแล้ว");
    } catch {
      onNotify("error", "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้");
    } finally {
      setBusyId(null);
    }
  }

  async function toggleVisibility(link: ProjectLinkDto) {
    setBusyId(link.id);
    try {
      const response = await fetch(`/api/admin/links/${link.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isVisible: !link.isVisible }),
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
        "link" in payload
      ) {
        const updated = (payload as { link: ProjectLinkDto }).link;
        onLinksChange((prev) =>
          prev.map((entry) => (entry.id === link.id ? updated : entry)),
        );
        onNotify(
          "success",
          updated.isVisible
            ? "เปิดแสดงการ์ดลิงก์บนหน้าเว็บแล้ว"
            : "ซ่อนการ์ดลิงก์จากหน้าเว็บชั่วคราวแล้ว",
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

    const previousIds = links.map((entry) => entry.id);
    const nextOrder = moveItemOrder(links, id, direction);
    const nextIds = nextOrder.map((entry) => entry.id);
    if (nextIds.every((entryId, idx) => entryId === previousIds[idx])) {
      return;
    }

    setReordering(true);
    onLinksChange((prev) => reorderItemsByIds(prev, nextIds));

    try {
      const response = await fetch("/api/admin/links/reorder", {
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
        onLinksChange((prev) => reorderItemsByIds(prev, previousIds));
        onNotify("error", extractApiError(payload, "ไม่สามารถจัดลำดับลิงก์ได้"));
        return;
      }

      if (
        typeof payload === "object" &&
        payload !== null &&
        "links" in payload &&
        Array.isArray((payload as { links: unknown }).links)
      ) {
        const serverLinks = (payload as { links: ProjectLinkDto[] }).links;
        const serverIds = serverLinks.map((entry) => entry.id);
        const sortById = new Map(
          serverLinks.map((entry) => [entry.id, entry.sortOrder]),
        );
        onLinksChange((prev) =>
          reorderItemsByIds(prev, serverIds).map((entry) => {
            const sortOrder = sortById.get(entry.id);
            return sortOrder !== undefined ? { ...entry, sortOrder } : entry;
          }),
        );
      }
      onNotify("success", "อัปเดตลำดับการ์ดลิงก์เรียบร้อยแล้ว");
    } catch {
      onLinksChange((prev) => reorderItemsByIds(prev, previousIds));
      onNotify("error", "ไม่สามารถบันทึกลำดับใหม่ได้");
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
      const response = await fetch(`/api/admin/links/${target.id}`, {
        method: "DELETE",
      });

      if (response.status === 401) {
        onUnauthorized();
        return;
      }

      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        onNotify("error", extractApiError(payload, "ไม่สามารถลบลิงก์ได้"));
        return;
      }

      onLinksChange((prev) => prev.filter((entry) => entry.id !== target.id));
      if (editingId === target.id) {
        setEditingId(null);
      }
      setDeleteTarget(null);
      onNotify("success", `ลบลิงก์ "${target.title}" เรียบร้อยแล้ว`);
    } catch {
      onNotify("error", "เกิดข้อผิดพลาดระหว่างลบข้อมูล");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-8">
      {/* Create Link Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="mb-5">
          <h2 className="text-lg font-semibold text-slate-900">
            เพิ่มลิงก์โปรเจกต์ / ระบบงานใหม่
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            รองรับ URL ขึ้นต้นด้วย https://, http://, เส้นทางภายใน (/...) หรือจุดอ้างอิง (#...)
          </p>
        </div>

        <form onSubmit={handleCreateSubmit} className="space-y-4" noValidate>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="new-link-title"
                className="block text-sm font-medium text-slate-700"
              >
                ชื่อระบบงาน <span className="text-rose-600">*</span>
              </label>
              <input
                id="new-link-title"
                type="text"
                maxLength={120}
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="เช่น ระบบจองห้องประชุมกลาง"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-cyan-600 focus:outline-none focus:ring-2 focus:ring-cyan-600/20"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="new-link-url"
                className="block text-sm font-medium text-slate-700"
              >
                URL ปลายทาง <span className="text-rose-600">*</span>
              </label>
              <input
                id="new-link-url"
                type="text"
                maxLength={2048}
                required
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://internal.example.com/ot-schedule"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-cyan-600 focus:outline-none focus:ring-2 focus:ring-cyan-600/20"
              />
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="new-link-desc"
                className="block text-sm font-medium text-slate-700"
              >
                คำอธิบายเพิ่มเติม
              </label>
              <textarea
                id="new-link-desc"
                rows={2}
                maxLength={500}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="อธิบายหน้าที่ของระบบเพื่อให้ทีมเลือกใช้งานได้ถูกต้อง..."
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-cyan-600 focus:outline-none focus:ring-2 focus:ring-cyan-600/20"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="new-link-badge"
                className="block text-sm font-medium text-slate-700"
              >
                ป้ายกำกับเสริม (ไม่บังคับ)
              </label>
              <input
                id="new-link-badge"
                type="text"
                maxLength={60}
                value={badgeText}
                onChange={(e) => setBadgeText(e.target.value)}
                placeholder="เช่น ระบบหลัก, อัปเดตใหม่ หรือ รอตั้งค่าลิงก์ในหน้า Admin"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-cyan-600 focus:outline-none focus:ring-2 focus:ring-cyan-600/20"
              />
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-sm font-medium text-slate-700">
              เลือกไอคอนประจำการ์ด
            </span>
            <IconPicker value={iconKey} onChange={setIconKey} />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <div className="flex flex-wrap items-center gap-4">
              <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={isVisible}
                  onChange={(e) => setIsVisible(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-cyan-600"
                />
                แสดงบนหน้าเว็บทันที
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={openInNewTab}
                  onChange={(e) => setOpenInNewTab(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-cyan-600"
                />
                เปิดลิงก์ในแท็บใหม่
              </label>
            </div>

            <button
              type="submit"
              disabled={creating}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400"
            >
              {creating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  กำลังบันทึก...
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  เพิ่มการ์ดลิงก์ใหม่
                </>
              )}
            </button>
          </div>
        </form>
      </section>

      {/* Links List */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-slate-900">
          รายการลิงก์โปรเจกต์ทั้งหมด ({links.length})
        </h2>

        {links.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
            ยังไม่มีลิงก์ระบบงาน กรุณาเพิ่มรายการใหม่จากแบบฟอร์มด้านบน
          </div>
        ) : (
          <div className="space-y-3">
            {links.map((link, index) => {
              const isEditing = editingId === link.id;
              const isBusy = busyId === link.id;
              const safeHref = safeUrlSchema.safeParse(link.url).success;

              return (
                <article
                  key={link.id}
                  className={`rounded-2xl border p-5 shadow-2xs transition-colors ${
                    link.isVisible
                      ? "border-slate-200 bg-white"
                      : "border-slate-200/80 bg-slate-50/75"
                  }`}
                >
                  {isEditing ? (
                    <div className="space-y-4">
                      <div className="grid gap-3 md:grid-cols-2">
                        <div>
                          <label
                            htmlFor={`edit-link-title-${link.id}`}
                            className="mb-1 block text-xs font-medium text-slate-700"
                          >
                            ชื่อระบบงาน
                          </label>
                          <input
                            id={`edit-link-title-${link.id}`}
                            type="text"
                            maxLength={120}
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-cyan-600 focus:outline-none focus:ring-2 focus:ring-cyan-600/20"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor={`edit-link-url-${link.id}`}
                            className="mb-1 block text-xs font-medium text-slate-700"
                          >
                            URL ปลายทาง
                          </label>
                          <input
                            id={`edit-link-url-${link.id}`}
                            type="text"
                            maxLength={2048}
                            value={editUrl}
                            onChange={(e) => setEditUrl(e.target.value)}
                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-cyan-600 focus:outline-none focus:ring-2 focus:ring-cyan-600/20"
                          />
                        </div>
                      </div>

                      <div className="grid gap-3 md:grid-cols-2">
                        <div>
                          <label
                            htmlFor={`edit-link-desc-${link.id}`}
                            className="mb-1 block text-xs font-medium text-slate-700"
                          >
                            คำอธิบาย
                          </label>
                          <textarea
                            id={`edit-link-desc-${link.id}`}
                            rows={2}
                            maxLength={500}
                            value={editDescription}
                            onChange={(e) => setEditDescription(e.target.value)}
                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-cyan-600 focus:outline-none focus:ring-2 focus:ring-cyan-600/20"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor={`edit-link-badge-${link.id}`}
                            className="mb-1 block text-xs font-medium text-slate-700"
                          >
                            ป้ายกำกับ (เว้นว่างเพื่อลบป้าย)
                          </label>
                          <input
                            id={`edit-link-badge-${link.id}`}
                            type="text"
                            maxLength={60}
                            value={editBadgeText}
                            onChange={(e) => setEditBadgeText(e.target.value)}
                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-cyan-600 focus:outline-none focus:ring-2 focus:ring-cyan-600/20"
                          />
                        </div>
                      </div>

                      <IconPicker value={editIconKey} onChange={setEditIconKey} />

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                        <div className="flex flex-wrap items-center gap-4">
                          <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                            <input
                              type="checkbox"
                              checked={editVisible}
                              onChange={(e) => setEditVisible(e.target.checked)}
                              className="h-4 w-4 rounded border-slate-300 text-cyan-600"
                            />
                            แสดงบนหน้าเว็บ
                          </label>
                          <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                            <input
                              type="checkbox"
                              checked={editNewTab}
                              onChange={(e) => setEditNewTab(e.target.checked)}
                              className="h-4 w-4 rounded border-slate-300 text-cyan-600"
                            />
                            เปิดในแท็บใหม่
                          </label>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            disabled={isBusy}
                            className="rounded-xl border border-slate-300 bg-white px-3.5 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                          >
                            ยกเลิก
                          </button>
                          <button
                            type="button"
                            onClick={() => saveEdit(link.id)}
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
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="flex min-w-0 items-start gap-3.5">
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cyan-50 text-cyan-700 ring-1 ring-cyan-200">
                            <LinkIconGlyph iconKey={link.iconKey} className="h-5 w-5" />
                          </div>
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-semibold text-slate-400">
                                #{index + 1}
                              </span>
                              <h3 className="text-base font-semibold text-slate-900">
                                {link.title}
                              </h3>
                              {link.badgeText && (
                                <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-amber-200">
                                  {link.badgeText}
                                </span>
                              )}
                              {!link.isVisible && (
                                <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                                  ซ่อนอยู่
                                </span>
                              )}
                            </div>

                            <p className="text-sm text-slate-600">
                              {link.description || "— ไม่มีคำอธิบาย —"}
                            </p>

                            <div className="flex flex-wrap items-center gap-3 pt-0.5 text-xs">
                              <span className="break-all rounded-md bg-slate-100 px-2 py-0.5 font-mono text-slate-700">
                                {link.url}
                              </span>
                              <span className="text-slate-500">
                                {link.openInNewTab ? "เปิดแท็บใหม่" : "เปิดหน้าต่างเดิม"}
                              </span>
                              {safeHref && !link.url.startsWith("#") && (
                                <a
                                  href={link.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 font-medium text-cyan-700 hover:underline"
                                >
                                  ทดสอบเปิดลิงก์
                                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                                </a>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleMove(link.id, "up")}
                            disabled={index === 0 || reordering || isBusy}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                            เลื่อนขึ้น
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMove(link.id, "down")}
                            disabled={
                              index === links.length - 1 || reordering || isBusy
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                            เลื่อนลง
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => toggleVisibility(link)}
                            disabled={isBusy || reordering}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                          >
                            {link.isVisible ? (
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
                            onClick={() => startEditing(link)}
                            disabled={isBusy || reordering}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            แก้ไข
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(link)}
                            disabled={isBusy || reordering}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            ลบ
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="ยืนยันการลบลิงก์โปรเจกต์"
        description={
          deleteTarget
            ? `ต้องการลบลิงก์ "${deleteTarget.title}" ออกจากพอร์ทัลใช่หรือไม่? การลบนี้ไม่สามารถย้อนกลับได้`
            : ""
        }
        confirmLabel="ลบลิงก์โปรเจกต์"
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
