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
  Link2,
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
      className="grid grid-cols-2 gap-2"
    >
      {LINK_ICON_OPTIONS.map((opt) => {
        const selected = value === opt.key;
        return (
          <button
            key={opt.key}
            type="button"
            onClick={() => onChange(opt.key)}
            aria-pressed={selected}
            className={`flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3] ${
              selected
                ? "border-[#8A45A3] bg-[#F7EDFC] text-[#2A222B] ring-1 ring-[#8A45A3]/30"
                : "border-[#E5E1E5] bg-white text-[#5E5560] hover:bg-[#FAF9FB] hover:text-[#2A222B]"
            }`}
          >
            <span
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                selected
                  ? "bg-[#8A45A3] text-white"
                  : "bg-[#F5F3F6] text-[#5E5560]"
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
        onNotify(
          "error",
          extractApiError(payload, "ไม่สามารถจัดลำดับลิงก์ได้"),
        );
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
    <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
      {/* Left Sticky Split Pane: Create Link Card */}
      <section className="rounded-[24px] border border-[#E5E1E5] bg-white p-6 shadow-[0_12px_34px_-22px_rgba(42,34,43,0.16)] xl:sticky xl:top-[96px] xl:col-span-5 xl:max-h-[calc(100vh-116px)] xl:overflow-y-auto 2xl:col-span-4">
        <div className="mb-5">
          <p className="font-display text-[11px] font-semibold tracking-[0.08em] text-[#8A45A3] uppercase">
            CREATE PROJECT LINK
          </p>
          <h2 className="mt-1 text-lg font-semibold text-[#2A222B]">
            เพิ่มลิงก์โปรเจกต์ / ระบบงานใหม่
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#5E5560]">
            รองรับ URL ขึ้นต้นด้วย https://, http://, เส้นทางภายใน (/...)
            หรือจุดอ้างอิง (#...)
          </p>
        </div>

        <form onSubmit={handleCreateSubmit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <label
              htmlFor="new-link-title"
              className="block text-sm font-medium text-[#2A222B]"
            >
              ชื่อระบบงาน <span className="text-[#BE123C]">*</span>
            </label>
            <input
              id="new-link-title"
              type="text"
              maxLength={120}
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="เช่น ระบบจองห้องประชุมกลาง"
              className="min-h-[44px] w-full rounded-xl border border-[#D5CED7] bg-white px-3.5 py-2.5 text-sm text-[#2A222B] placeholder:text-[#8A7F8D] transition-colors hover:border-[#A25FBA] focus:border-[#8A45A3] focus:outline-none focus:ring-2 focus:ring-[#8A45A3]/20"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="new-link-url"
              className="block text-sm font-medium text-[#2A222B]"
            >
              URL ปลายทาง <span className="text-[#BE123C]">*</span>
            </label>
            <input
              id="new-link-url"
              type="text"
              maxLength={2048}
              required
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://internal.example.com/ot-schedule"
              className="min-h-[44px] w-full rounded-xl border border-[#D5CED7] bg-white px-3.5 py-2.5 font-mono text-sm text-[#2A222B] placeholder:text-[#8A7F8D] transition-colors hover:border-[#A25FBA] focus:border-[#8A45A3] focus:outline-none focus:ring-2 focus:ring-[#8A45A3]/20"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="new-link-desc"
              className="block text-sm font-medium text-[#2A222B]"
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
              className="w-full rounded-xl border border-[#D5CED7] bg-white px-3.5 py-2 text-sm leading-[1.6] text-[#2A222B] placeholder:text-[#8A7F8D] transition-colors hover:border-[#A25FBA] focus:border-[#8A45A3] focus:outline-none focus:ring-2 focus:ring-[#8A45A3]/20"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="new-link-badge"
              className="block text-sm font-medium text-[#2A222B]"
            >
              ป้ายกำกับเสริม (ไม่บังคับ)
            </label>
            <input
              id="new-link-badge"
              type="text"
              maxLength={60}
              value={badgeText}
              onChange={(e) => setBadgeText(e.target.value)}
              placeholder="เช่น ระบบหลัก, อัปเดตใหม่"
              className="min-h-[44px] w-full rounded-xl border border-[#D5CED7] bg-white px-3.5 py-2.5 text-sm text-[#2A222B] placeholder:text-[#8A7F8D] transition-colors hover:border-[#A25FBA] focus:border-[#8A45A3] focus:outline-none focus:ring-2 focus:ring-[#8A45A3]/20"
            />
          </div>

          <div className="space-y-2">
            <span className="block text-sm font-medium text-[#2A222B]">
              เลือกไอคอนประจำการ์ด
            </span>
            <IconPicker value={iconKey} onChange={setIconKey} />
          </div>

          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#E5E1E5] bg-[#FAF9FB] px-3.5 py-2">
            <label className="flex min-h-[44px] md:min-h-[36px] cursor-pointer items-center gap-2 text-sm text-[#2A222B]">
              <input
                type="checkbox"
                checked={isVisible}
                onChange={(e) => setIsVisible(e.target.checked)}
                className="h-4 w-4 rounded border-[#D5CED7] accent-[#8A45A3]"
              />
              แสดงบนหน้าเว็บทันที
            </label>
            <label className="flex min-h-[44px] md:min-h-[36px] cursor-pointer items-center gap-2 text-sm text-[#2A222B]">
              <input
                type="checkbox"
                checked={openInNewTab}
                onChange={(e) => setOpenInNewTab(e.target.checked)}
                className="h-4 w-4 rounded border-[#D5CED7] accent-[#8A45A3]"
              />
              เปิดลิงก์ในแท็บใหม่
            </label>
          </div>

          <button
            type="submit"
            disabled={creating}
            className="tf-btn-primary inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3] disabled:cursor-not-allowed disabled:opacity-55"
          >
            {creating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>กำลังบันทึก...</span>
              </>
            ) : (
              <>
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>เพิ่มการ์ดลิงก์ใหม่</span>
              </>
            )}
          </button>
        </form>
      </section>

      {/* Right Split Pane: Links Grid */}
      <section className="space-y-4 xl:col-span-7 2xl:col-span-8">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] border border-[#E5E1E5] bg-white px-6 py-4 shadow-[0_8px_24px_-20px_rgba(42,34,43,0.12)]">
          <div>
            <h2 className="text-base font-semibold text-[#2A222B] sm:text-lg">
              รายการลิงก์โปรเจกต์ทั้งหมด{" "}
              <span className="font-display text-[#8A45A3] tabular-nums">
                ({links.length})
              </span>
            </h2>
            <p className="mt-0.5 text-xs text-[#5E5560] sm:text-sm">
              การ์ด 2 รายการแรกที่เปิดแสดงผลจะปรากฏเป็นทางลัดด่วนบน Portal
              Snapshot หน้าแรกด้วย
            </p>
          </div>
        </div>

        {links.length === 0 ? (
          <div className="rounded-[24px] border border-dashed border-[#D5CED7] bg-white p-12 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F7EDFC] text-[#8A45A3]">
              <Link2 className="h-6 w-6" aria-hidden="true" />
            </div>
            <p className="text-sm font-semibold text-[#2A222B]">
              ยังไม่มีลิงก์ระบบงาน
            </p>
            <p className="mt-1 text-xs text-[#5E5560]">
              กรอกข้อมูลจากฟอร์มด้านซ้ายเพื่อเพิ่มการ์ดทางลัดแรกให้ทีม
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 2xl:grid-cols-2">
            {links.map((link, index) => {
              const isEditing = editingId === link.id;
              const isBusy = busyId === link.id;
              const safeHref = safeUrlSchema.safeParse(link.url).success;

              return (
                <article
                  key={link.id}
                  className={`flex flex-col justify-between rounded-[24px] border p-5 transition-colors ${
                    isEditing ? "2xl:col-span-2" : ""
                  } ${
                    link.isVisible
                      ? "border-[#E5E1E5] bg-white shadow-[0_10px_28px_-22px_rgba(42,34,43,0.14)]"
                      : "border-[#E5E1E5] bg-[#F5F3F6]/90"
                  }`}
                >
                  {isEditing ? (
                    <div className="space-y-4">
                      <div className="grid gap-3 md:grid-cols-2">
                        <div>
                          <label
                            htmlFor={`edit-link-title-${link.id}`}
                            className="mb-1 block text-xs font-medium text-[#2A222B]"
                          >
                            ชื่อระบบงาน
                          </label>
                          <input
                            id={`edit-link-title-${link.id}`}
                            type="text"
                            maxLength={120}
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            className="min-h-[42px] w-full rounded-xl border border-[#D5CED7] bg-white px-3 py-2 text-sm text-[#2A222B] focus:border-[#8A45A3] focus:outline-none focus:ring-2 focus:ring-[#8A45A3]/20"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor={`edit-link-url-${link.id}`}
                            className="mb-1 block text-xs font-medium text-[#2A222B]"
                          >
                            URL ปลายทาง
                          </label>
                          <input
                            id={`edit-link-url-${link.id}`}
                            type="text"
                            maxLength={2048}
                            value={editUrl}
                            onChange={(e) => setEditUrl(e.target.value)}
                            className="min-h-[42px] w-full rounded-xl border border-[#D5CED7] bg-white px-3 py-2 font-mono text-sm text-[#2A222B] focus:border-[#8A45A3] focus:outline-none focus:ring-2 focus:ring-[#8A45A3]/20"
                          />
                        </div>
                      </div>

                      <div className="grid gap-3 md:grid-cols-2">
                        <div>
                          <label
                            htmlFor={`edit-link-desc-${link.id}`}
                            className="mb-1 block text-xs font-medium text-[#2A222B]"
                          >
                            คำอธิบาย
                          </label>
                          <textarea
                            id={`edit-link-desc-${link.id}`}
                            rows={2}
                            maxLength={500}
                            value={editDescription}
                            onChange={(e) => setEditDescription(e.target.value)}
                            className="w-full rounded-xl border border-[#D5CED7] bg-white px-3 py-2 text-sm leading-[1.6] text-[#2A222B] focus:border-[#8A45A3] focus:outline-none focus:ring-2 focus:ring-[#8A45A3]/20"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor={`edit-link-badge-${link.id}`}
                            className="mb-1 block text-xs font-medium text-[#2A222B]"
                          >
                            ป้ายกำกับ (เว้นว่างเพื่อลบป้าย)
                          </label>
                          <input
                            id={`edit-link-badge-${link.id}`}
                            type="text"
                            maxLength={60}
                            value={editBadgeText}
                            onChange={(e) => setEditBadgeText(e.target.value)}
                            className="min-h-[42px] w-full rounded-xl border border-[#D5CED7] bg-white px-3 py-2 text-sm text-[#2A222B] focus:border-[#8A45A3] focus:outline-none focus:ring-2 focus:ring-[#8A45A3]/20"
                          />
                        </div>
                      </div>

                      <IconPicker
                        value={editIconKey}
                        onChange={setEditIconKey}
                      />

                      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EFEBF0] pt-3">
                        <div className="flex flex-wrap items-center gap-4">
                          <label className="flex min-h-[44px] md:min-h-[40px] cursor-pointer items-center gap-2 text-sm text-[#2A222B]">
                            <input
                              type="checkbox"
                              checked={editVisible}
                              onChange={(e) => setEditVisible(e.target.checked)}
                              className="h-4 w-4 rounded border-[#D5CED7] accent-[#8A45A3]"
                            />
                            แสดงบนหน้าเว็บ
                          </label>
                          <label className="flex min-h-[44px] md:min-h-[40px] cursor-pointer items-center gap-2 text-sm text-[#2A222B]">
                            <input
                              type="checkbox"
                              checked={editNewTab}
                              onChange={(e) => setEditNewTab(e.target.checked)}
                              className="h-4 w-4 rounded border-[#D5CED7] accent-[#8A45A3]"
                            />
                            เปิดในแท็บใหม่
                          </label>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            disabled={isBusy}
                            className="tf-btn-secondary min-h-[44px] md:min-h-[40px] cursor-pointer px-3.5 py-1.5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3]"
                          >
                            ยกเลิก
                          </button>
                          <button
                            type="button"
                            onClick={() => saveEdit(link.id)}
                            disabled={isBusy}
                            className="inline-flex min-h-[44px] md:min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl bg-[#8A45A3] px-4 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-[#7A3B91] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3] disabled:opacity-60"
                          >
                            {isBusy ? (
                              <Loader2
                                className="h-4 w-4 animate-spin"
                                aria-hidden="true"
                              />
                            ) : (
                              <Check className="h-4 w-4" aria-hidden="true" />
                            )}
                            บันทึกการแก้ไข
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex h-full flex-col justify-between gap-4">
                      <div className="flex min-w-0 items-start gap-3.5">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#F7EDFC] text-[#8A45A3]">
                          <LinkIconGlyph
                            iconKey={link.iconKey}
                            className="h-5 w-5"
                          />
                        </div>
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-display text-xs font-semibold text-[#5E5560] tabular-nums">
                              #{String(index + 1).padStart(2, "0")}
                            </span>
                            <h3 className="text-base font-semibold leading-snug text-[#2A222B]">
                              {link.title}
                            </h3>
                            {link.badgeText && (
                              <span className="rounded-full bg-[#F3E6F8] px-2.5 py-0.5 text-xs font-medium text-[#7A3B91]">
                                {link.badgeText}
                              </span>
                            )}
                            {!link.isVisible && (
                              <span className="rounded-full bg-[#EFEBF0] px-2.5 py-0.5 text-xs font-medium text-[#5E5560]">
                                ซ่อนอยู่
                              </span>
                            )}
                          </div>

                          <p className="text-sm leading-[1.6] text-[#5E5560]">
                            {link.description || "— ไม่มีคำอธิบาย —"}
                          </p>

                          <div className="flex flex-wrap items-center gap-2.5 pt-1 text-xs">
                            <span className="break-all rounded-lg bg-[#FAF9FB] px-2.5 py-1 font-mono text-[#2A222B] ring-1 ring-[#E5E1E5]">
                              {link.url}
                            </span>
                            <span className="text-[#5E5560]">
                              {link.openInNewTab
                                ? "เปิดแท็บใหม่"
                                : "เปิดหน้าต่างเดิม"}
                            </span>
                            {safeHref && !link.url.startsWith("#") && (
                              <a
                                href={link.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-semibold text-[#8A45A3] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3]"
                              >
                                ทดสอบเปิดลิงก์
                                <ExternalLink
                                  className="h-3 w-3"
                                  aria-hidden="true"
                                />
                              </a>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EFEBF0] pt-3">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleMove(link.id, "up")}
                            disabled={index === 0 || reordering || isBusy}
                            className="inline-flex min-h-[44px] md:min-h-[40px] cursor-pointer items-center gap-1 rounded-xl border border-[#E5E1E5] bg-white px-2.5 py-1.5 text-xs font-medium text-[#2A222B] transition-colors hover:bg-[#EFEBF0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3] disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <ArrowUp
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            เลื่อนขึ้น
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMove(link.id, "down")}
                            disabled={
                              index === links.length - 1 || reordering || isBusy
                            }
                            className="inline-flex min-h-[44px] md:min-h-[40px] cursor-pointer items-center gap-1 rounded-xl border border-[#E5E1E5] bg-white px-2.5 py-1.5 text-xs font-medium text-[#2A222B] transition-colors hover:bg-[#EFEBF0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3] disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <ArrowDown
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            เลื่อนลง
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => toggleVisibility(link)}
                            disabled={isBusy || reordering}
                            className="inline-flex min-h-[44px] md:min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#E5E1E5] bg-white px-3 py-1.5 text-xs font-medium text-[#2A222B] transition-colors hover:bg-[#EFEBF0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3] disabled:opacity-50"
                          >
                            {link.isVisible ? (
                              <>
                                <EyeOff
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                                ซ่อน
                              </>
                            ) : (
                              <>
                                <Eye
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                                แสดงผล
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => startEditing(link)}
                            disabled={isBusy || reordering}
                            className="inline-flex min-h-[44px] md:min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#E5E1E5] bg-white px-3 py-1.5 text-xs font-medium text-[#2A222B] transition-colors hover:bg-[#EFEBF0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3] disabled:opacity-50"
                          >
                            <Pencil
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            แก้ไข
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(link)}
                            disabled={isBusy || reordering}
                            className="inline-flex min-h-[44px] md:min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3 py-1.5 text-xs font-medium text-[#BE123C] transition-colors hover:bg-[#FFE4E6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3] disabled:opacity-50"
                          >
                            <Trash2
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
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
