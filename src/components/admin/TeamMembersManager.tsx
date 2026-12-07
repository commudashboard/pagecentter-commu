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
  ArrowUp,
  Check,
  Eye,
  EyeOff,
  ImagePlus,
  Loader2,
  Pencil,
  RotateCcw,
  Trash2,
  User,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import {
  extractMemberInitials,
  TeamMemberCard,
} from "@/components/portal/TeamMemberCard";
import { MAX_UPLOAD_BYTES } from "@/lib/security/upload-constants";
import { ConfirmDialog } from "./ConfirmDialog";
import {
  extractApiError,
  formatFileSize,
  moveItemOrder,
  reorderItemsByIds,
  validateClientImageFile,
  type TeamMemberDto,
} from "./helpers";

interface TeamMembersManagerProps {
  members: TeamMemberDto[];
  onMembersChange: Dispatch<SetStateAction<TeamMemberDto[]>>;
  onNotify: (tone: "success" | "error", message: string) => void;
  onUnauthorized: () => void;
}

const DEPARTMENT_PRESETS = [
  "Command Operations",
  "Infrastructure",
  "Team & Automation",
  "Operations Support",
] as const;

const FOCUS_ROSTER_HEADING = "__ROSTER_HEADING__";

function RosterMemberAvatar({
  name,
  imageUrl,
  isVisible,
}: {
  name: string;
  imageUrl: string | null;
  isVisible: boolean;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImage = Boolean(imageUrl && failedSrc !== imageUrl);
  const initials = extractMemberInitials(name);

  return (
    <div
      className={`relative h-20 w-16 shrink-0 overflow-hidden rounded-xl border border-[#D5CED7] bg-[#F7EDFC] ${
        isVisible ? "" : "opacity-65 grayscale-[30%]"
      }`}
    >
      {showImage && imageUrl ? (
        <>
          {/* Standard <img> supports /api/uploads/* and Vercel Blob URLs cleanly */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imageUrl}
            alt=""
            loading="lazy"
            onError={() => setFailedSrc(imageUrl)}
            className="h-full w-full object-cover object-top"
          />
        </>
      ) : (
        <div
          aria-hidden="true"
          className="flex h-full w-full items-center justify-center text-[#8A45A3] select-none"
        >
          {initials ? (
            <span className="font-display text-lg font-semibold leading-none tracking-normal">
              {initials}
            </span>
          ) : (
            <User className="h-6 w-6 text-[#8A45A3]/70" aria-hidden="true" />
          )}
        </div>
      )}
    </div>
  );
}

export function TeamMembersManager({
  members,
  onMembersChange,
  onNotify,
  onUnauthorized,
}: TeamMembersManagerProps) {
  const formSectionRef = useRef<HTMLElement | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const rosterHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const rowActionRefs = useRef<Map<string, HTMLButtonElement | null>>(new Map());
  const pendingPostDeleteFocusRef = useRef<string | null>(null);

  // Single Create / Edit form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [department, setDepartment] = useState("");
  const [bio, setBio] = useState("");
  const [isVisible, setIsVisible] = useState(true);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [removeExistingPhoto, setRemoveExistingPhoto] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Roster action states
  const [busyId, setBusyId] = useState<string | null>(null);
  const [reordering, setReordering] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<TeamMemberDto | null>(null);
  const [deleting, setDeleting] = useState(false);

  const editingMember =
    editingId !== null
      ? (members.find((entry) => entry.id === editingId) ?? null)
      : null;

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  // Restore focus deterministically after a confirmed deletion removes the row
  useEffect(() => {
    if (deleteTarget !== null) {
      return;
    }
    const target = pendingPostDeleteFocusRef.current;
    if (!target) {
      return;
    }
    pendingPostDeleteFocusRef.current = null;

    if (target === FOCUS_ROSTER_HEADING) {
      rosterHeadingRef.current?.focus();
      return;
    }

    const nextRowButton = rowActionRefs.current.get(target);
    if (nextRowButton && nextRowButton.isConnected) {
      nextRowButton.focus();
      return;
    }

    rosterHeadingRef.current?.focus();
  }, [deleteTarget, members]);

  function clearSelectedFile() {
    setSelectedFile(null);
    setPreviewUrl(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  function resetForm() {
    setEditingId(null);
    setName("");
    setRole("");
    setDepartment("");
    setBio("");
    setIsVisible(true);
    setRemoveExistingPhoto(false);
    setFormError(null);
    clearSelectedFile();
  }

  function focusNameInput(scrollIntoView = false) {
    if (scrollIntoView && formSectionRef.current) {
      formSectionRef.current.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }
    nameInputRef.current?.focus();
  }

  function startEditing(member: TeamMemberDto) {
    setEditingId(member.id);
    setName(member.name);
    setRole(member.role);
    setDepartment(member.department ?? "");
    setBio(member.bio ?? "");
    setIsVisible(member.isVisible);
    setRemoveExistingPhoto(false);
    setFormError(null);
    clearSelectedFile();
    focusNameInput(true);
  }

  function handlePickedFile(file: File | null) {
    if (!file) {
      return;
    }

    const validation = validateClientImageFile(file);
    if (!validation.ok) {
      clearSelectedFile();
      setFormError(validation.message);
      onNotify("error", validation.message);
      return;
    }

    setFormError(null);
    setRemoveExistingPhoto(false);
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

  function handleRemovePhotoClick() {
    if (selectedFile) {
      clearSelectedFile();
      return;
    }
    if (editingMember?.imageUrl) {
      setRemoveExistingPhoto(true);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) {
      return;
    }

    const trimmedName = name.trim();
    const trimmedRole = role.trim();
    if (!trimmedName) {
      const msg = "กรุณากรอกชื่อสมาชิก";
      setFormError(msg);
      onNotify("error", msg);
      nameInputRef.current?.focus();
      return;
    }
    if (!trimmedRole) {
      const msg = "กรุณากรอกตำแหน่งงาน";
      setFormError(msg);
      onNotify("error", msg);
      return;
    }

    if (selectedFile) {
      const clientCheck = validateClientImageFile(selectedFile);
      if (!clientCheck.ok) {
        setFormError(clientCheck.message);
        onNotify("error", clientCheck.message);
        return;
      }
    }

    setSubmitting(true);
    setFormError(null);

    try {
      const formData = new FormData();
      formData.append("name", trimmedName);
      formData.append("role", trimmedRole);
      formData.append("department", department.trim());
      formData.append("bio", bio.trim());
      formData.append("isVisible", String(isVisible));

      if (selectedFile) {
        formData.append("file", selectedFile);
      } else if (editingMember && removeExistingPhoto) {
        formData.append("removePhoto", "true");
      }

      const isEditMode = Boolean(editingMember);
      const url = editingMember
        ? `/api/admin/members/${editingMember.id}`
        : "/api/admin/members";

      const response = await fetch(url, {
        method: isEditMode ? "PATCH" : "POST",
        body: formData,
      });

      if (response.status === 401) {
        onUnauthorized();
        return;
      }

      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        // Preserve draft and published photo on failure
        const errorText = extractApiError(
          payload,
          isEditMode
            ? "ไม่สามารถบันทึกการแก้ไขสมาชิกทีมได้ กรุณาลองใหม่อีกครั้ง"
            : "ไม่สามารถเพิ่มสมาชิกทีมได้ กรุณาลองใหม่อีกครั้ง",
        );
        setFormError(errorText);
        onNotify("error", errorText);
        return;
      }

      if (
        typeof payload === "object" &&
        payload !== null &&
        "member" in payload
      ) {
        const saved = (payload as { member: TeamMemberDto }).member;
        if (isEditMode) {
          onMembersChange((prev) =>
            prev.map((entry) => (entry.id === saved.id ? saved : entry)),
          );
        } else {
          onMembersChange((prev) => [...prev, saved]);
        }
      }

      resetForm();
      onNotify(
        "success",
        isEditMode
          ? `บันทึกข้อมูล "${trimmedName}" เรียบร้อยแล้ว`
          : `เพิ่ม "${trimmedName}" เข้าสู่รายชื่อสมาชิกทีมเรียบร้อยแล้ว`,
      );
    } catch {
      const msg = "เกิดข้อผิดพลาดระหว่างเชื่อมต่อเซิร์ฟเวอร์ กรุณาลองใหม่อีกครั้ง";
      setFormError(msg);
      onNotify("error", msg);
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleVisibility(member: TeamMemberDto) {
    if (busyId !== null || reordering) {
      return;
    }

    setBusyId(member.id);
    try {
      const response = await fetch(`/api/admin/members/${member.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isVisible: !member.isVisible }),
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
        "member" in payload
      ) {
        const updated = (payload as { member: TeamMemberDto }).member;
        onMembersChange((prev) =>
          prev.map((entry) => (entry.id === member.id ? updated : entry)),
        );
        if (editingId === member.id) {
          setIsVisible(updated.isVisible);
        }
        onNotify(
          "success",
          updated.isVisible
            ? `เปิดแสดง "${updated.name}" บนหน้าเว็บหลักแล้ว`
            : `ซ่อน "${updated.name}" จากหน้าเว็บหลักชั่วคราวแล้ว`,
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

    const previousIds = members.map((entry) => entry.id);
    const nextOrder = moveItemOrder(members, id, direction);
    const nextIds = nextOrder.map((entry) => entry.id);
    if (nextIds.every((entryId, idx) => entryId === previousIds[idx])) {
      return;
    }

    setReordering(true);
    onMembersChange((prev) => reorderItemsByIds(prev, nextIds));

    try {
      const response = await fetch("/api/admin/members/reorder", {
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
        onMembersChange((prev) => reorderItemsByIds(prev, previousIds));
        onNotify(
          "error",
          extractApiError(payload, "ไม่สามารถจัดลำดับสมาชิกทีมได้"),
        );
        return;
      }

      if (
        typeof payload === "object" &&
        payload !== null &&
        "members" in payload &&
        Array.isArray((payload as { members: unknown }).members)
      ) {
        const serverMembers = (payload as { members: TeamMemberDto[] }).members;
        const serverIds = serverMembers.map((entry) => entry.id);
        const sortById = new Map(
          serverMembers.map((entry) => [entry.id, entry.sortOrder]),
        );
        onMembersChange((prev) =>
          reorderItemsByIds(prev, serverIds).map((entry) => {
            const sortOrder = sortById.get(entry.id);
            return sortOrder !== undefined ? { ...entry, sortOrder } : entry;
          }),
        );
      }

      onNotify("success", "อัปเดตลำดับสมาชิกทีมเรียบร้อยแล้ว");
    } catch {
      onMembersChange((prev) => reorderItemsByIds(prev, previousIds));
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
    const deletedIndex = members.findIndex((entry) => entry.id === target.id);
    const nextFocusId =
      members[deletedIndex + 1]?.id ??
      members[deletedIndex - 1]?.id ??
      FOCUS_ROSTER_HEADING;

    setDeleting(true);

    try {
      const response = await fetch(`/api/admin/members/${target.id}`, {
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
          extractApiError(payload, "ไม่สามารถลบข้อมูลสมาชิกทีมได้"),
        );
        return;
      }

      pendingPostDeleteFocusRef.current = nextFocusId;
      onMembersChange((prev) => prev.filter((entry) => entry.id !== target.id));
      if (editingId === target.id) {
        resetForm();
      }
      setDeleteTarget(null);
      onNotify("success", `ลบ "${target.name}" ออกจากรายชื่อทีมเรียบร้อยแล้ว`);
    } catch {
      onNotify("error", "เกิดข้อผิดพลาดระหว่างลบข้อมูล กรุณาลองใหม่อีกครั้ง");
    } finally {
      setDeleting(false);
    }
  }

  const maxMb = Math.round(MAX_UPLOAD_BYTES / (1024 * 1024));
  const visibleCount = members.filter((entry) => entry.isVisible).length;

  const activePreviewImageUrl = previewUrl
    ? previewUrl
    : editingMember && !removeExistingPhoto
      ? editingMember.imageUrl
      : null;

  const hasSavedPhoto = Boolean(editingMember?.imageUrl);
  const hasActivePhoto = Boolean(selectedFile || (hasSavedPhoto && !removeExistingPhoto));

  return (
    <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
      {/* Left Sticky Split Pane: Single Create / Edit Form + Live Card Preview */}
      <section
        ref={formSectionRef}
        className="rounded-[24px] border border-[#E5E1E5] bg-white p-6 shadow-[0_12px_34px_-22px_rgba(42,34,43,0.16)] xl:sticky xl:top-[96px] xl:col-span-5 xl:max-h-[calc(100vh-116px)] xl:overflow-y-auto 2xl:col-span-4"
      >
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-display text-[11px] font-semibold tracking-[0.08em] text-[#8A45A3] uppercase">
              {editingMember ? "EDIT TEAM MEMBER" : "ADD TEAM MEMBER"}
            </p>
            <h2 className="mt-1 font-display text-lg font-semibold leading-[1.3] text-[#2A222B]">
              {editingMember ? "แก้ไขข้อมูลสมาชิกทีม" : "เพิ่มสมาชิกทีมใหม่"}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#5E5560]">
              รูปประจำตัวไม่บังคับ หากไม่ใส่อัปโหลด ระบบจะแสดงอักษรย่ออัตโนมัติ
            </p>
          </div>

          {editingMember ? (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#E5E1E5] bg-[#FAF9FB] px-3 py-1.5 text-xs font-medium text-[#5E5560] transition-colors hover:bg-[#EFEBF0] hover:text-[#2A222B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3] md:min-h-[34px]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>ยกเลิกแก้ไข</span>
            </button>
          ) : (
            <span className="rounded-full bg-[#F3E6F8] px-3 py-1 text-xs font-semibold text-[#7A3B91] tabular-nums">
              รูปสูงสุด {maxMb} MB
            </span>
          )}
        </div>

        {/* Live Shared TeamMemberCard Preview */}
        <div className="mb-5 rounded-2xl border border-[#E5E1E5] bg-[#F5F3F6] p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <span className="font-display text-[11px] font-semibold tracking-[0.06em] text-[#5E5560] uppercase">
              ตัวอย่างการ์ดบนหน้าเว็บ
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                isVisible
                  ? "bg-[#DCFCE7] text-[#15803D]"
                  : "bg-[#EFEBF0] text-[#5E5560]"
              }`}
            >
              {isVisible ? "แสดงบนหน้าเว็บ" : "ซ่อนชั่วคราว"}
            </span>
          </div>
          <div className="mx-auto w-full max-w-[232px]">
            <TeamMemberCard
              variant="preview"
              allowBlobPreview
              member={{
                name,
                role,
                department,
                bio,
                imageUrl: activePreviewImageUrl,
              }}
              placeholderName="ชื่อ-นามสกุลสมาชิก"
              placeholderRole="ตำแหน่งหรือบทบาทในทีม"
            />
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {formError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-2xl border border-[#FECDD3] bg-[#FFF1F2] px-4 py-3 text-sm text-[#9F1239]"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-[#BE123C]"
                aria-hidden="true"
              />
              <span>{formError}</span>
            </div>
          )}

          {/* Optional Portrait Upload / Replace / Remove Controls */}
          <div className="space-y-2">
            <span className="block text-sm font-medium text-[#2A222B]">
              รูปภาพสมาชิก (ไม่บังคับ · สัดส่วน 4:5)
            </span>

            <input
              ref={fileInputRef}
              id="member-photo-input"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileInputChange}
              className="sr-only"
            />

            {hasActivePhoto ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E5E1E5] bg-[#FAF9FB] px-3.5 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-[#2A222B]">
                    {selectedFile ? selectedFile.name : "ใช้รูปภาพปัจจุบัน"}
                  </p>
                  <p className="text-[11px] text-[#5E5560] tabular-nums">
                    {selectedFile
                      ? `${formatFileSize(selectedFile.size)} · รอบันทึก`
                      : "อัปโหลดใหม่เพื่อเปลี่ยน หรือกดลบรูปเพื่อใช้อักษรย่อ"}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="min-h-[44px] cursor-pointer rounded-xl border border-[#E5E1E5] bg-white px-3 py-1.5 text-xs font-medium text-[#2A222B] transition-colors hover:bg-[#EFEBF0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3] md:min-h-[36px]"
                  >
                    เปลี่ยนรูป
                  </button>
                  <button
                    type="button"
                    onClick={handleRemovePhotoClick}
                    className="min-h-[44px] cursor-pointer rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3 py-1.5 text-xs font-medium text-[#BE123C] transition-colors hover:bg-[#FFE4E6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3] md:min-h-[36px]"
                  >
                    ลบรูปภาพ
                  </button>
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
                aria-label="คลิกหรือลากไฟล์รูปภาพสมาชิกมาวางเพื่ออัปโหลด"
                className={`flex min-h-[112px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-4 text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3] ${
                  isDragging
                    ? "border-[#8A45A3] bg-[#F7EDFC]"
                    : "border-[#D5CED7] bg-[#FAF9FB] hover:border-[#A25FBA] hover:bg-[#F7EDFC]/60"
                }`}
              >
                <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-[#F3E6F8] text-[#8A45A3]">
                  <ImagePlus className="h-5 w-5" aria-hidden="true" />
                </div>
                <p className="text-xs font-semibold text-[#2A222B]">
                  คลิกเลือกรูปสมาชิก หรือลากไฟล์มาวางที่นี่
                </p>
                <p className="mt-0.5 text-[11px] text-[#5E5560]">
                  JPG, PNG, WebP · ขนาดไม่เกิน {maxMb} MB (ไม่อนุญาต SVG)
                </p>
              </div>
            )}

            {editingMember && hasSavedPhoto && removeExistingPhoto && !selectedFile && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-xs text-[#92400E]">
                <span>รูปเดิมจะถูกลบเมื่อกดบันทึก (การ์ดจะแสดงอักษรย่อแทน)</span>
                <button
                  type="button"
                  onClick={() => setRemoveExistingPhoto(false)}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-lg px-2 py-1 font-semibold text-[#78350F] underline underline-offset-2 hover:text-[#451A03] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3] md:min-h-[32px]"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>ใช้รูปเดิมกลับคืน</span>
                </button>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="member-name"
              className="block text-sm font-medium text-[#2A222B]"
            >
              ชื่อ-นามสกุล <span className="text-[#BE123C]">*</span>
            </label>
            <input
              ref={nameInputRef}
              id="member-name"
              type="text"
              maxLength={100}
              required
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="เช่น สมชาย วัฒนากูล"
              className="min-h-[44px] w-full rounded-xl border border-[#D5CED7] bg-white px-3.5 py-2.5 text-sm text-[#2A222B] placeholder:text-[#8A7F8D] transition-colors hover:border-[#A25FBA] focus:border-[#8A45A3] focus:outline-none focus:ring-2 focus:ring-[#8A45A3]/20"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="member-role"
              className="block text-sm font-medium text-[#2A222B]"
            >
              ตำแหน่ง / บทบาทในทีม <span className="text-[#BE123C]">*</span>
            </label>
            <input
              id="member-role"
              type="text"
              maxLength={120}
              required
              value={role}
              onChange={(event) => setRole(event.target.value)}
              placeholder="เช่น หัวหน้าทีมปฏิบัติการสื่อสาร"
              className="min-h-[44px] w-full rounded-xl border border-[#D5CED7] bg-white px-3.5 py-2.5 text-sm text-[#2A222B] placeholder:text-[#8A7F8D] transition-colors hover:border-[#A25FBA] focus:border-[#8A45A3] focus:outline-none focus:ring-2 focus:ring-[#8A45A3]/20"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="member-department"
              className="block text-sm font-medium text-[#2A222B]"
            >
              ฝ่าย / กลุ่มงาน (ไม่บังคับ)
            </label>
            <input
              id="member-department"
              type="text"
              maxLength={60}
              value={department}
              onChange={(event) => setDepartment(event.target.value)}
              placeholder="เช่น Command Operations"
              className="min-h-[44px] w-full rounded-xl border border-[#D5CED7] bg-white px-3.5 py-2 text-sm text-[#2A222B] placeholder:text-[#8A7F8D] transition-colors hover:border-[#A25FBA] focus:border-[#8A45A3] focus:outline-none focus:ring-2 focus:ring-[#8A45A3]/20"
            />
            <div className="flex flex-wrap gap-1.5 pt-1">
              {DEPARTMENT_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setDepartment(preset)}
                  className={`min-h-[44px] cursor-pointer rounded-full px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3] md:min-h-[32px] md:px-2.5 ${
                    department === preset
                      ? "bg-[#2A222B] text-white"
                      : "bg-[#F5F3F6] text-[#5E5560] hover:bg-[#EFEBF0] hover:text-[#2A222B]"
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="member-bio"
                className="block text-sm font-medium text-[#2A222B]"
              >
                คำแนะนำตัวสั้น (ไม่บังคับ)
              </label>
              <span className="text-[11px] text-[#5E5560] tabular-nums">
                {bio.length}/240
              </span>
            </div>
            <textarea
              id="member-bio"
              rows={3}
              maxLength={240}
              value={bio}
              onChange={(event) => setBio(event.target.value)}
              placeholder="ความรับผิดชอบหลักหรือความเชี่ยวชาญ (แสดงสูงสุด 2 บรรทัดบนการ์ด)"
              className="w-full rounded-xl border border-[#D5CED7] bg-white px-3.5 py-2.5 text-sm leading-[1.6] text-[#2A222B] placeholder:text-[#8A7F8D] transition-colors hover:border-[#A25FBA] focus:border-[#8A45A3] focus:outline-none focus:ring-2 focus:ring-[#8A45A3]/20"
            />
          </div>

          <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border border-[#E5E1E5] bg-[#FAF9FB] px-3.5 py-2.5 text-sm font-medium text-[#2A222B]">
            <input
              type="checkbox"
              checked={isVisible}
              onChange={(event) => setIsVisible(event.target.checked)}
              className="h-4 w-4 rounded border-[#D5CED7] accent-[#8A45A3]"
            />
            <span>แสดงบนหน้าเว็บหลัก</span>
          </label>

          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={submitting}
              className="tf-btn-primary inline-flex min-h-[46px] flex-1 cursor-pointer items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3] disabled:cursor-not-allowed disabled:opacity-55"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>กำลังบันทึก...</span>
                </>
              ) : editingMember ? (
                <>
                  <Check className="h-4 w-4" aria-hidden="true" />
                  <span>บันทึกการแก้ไข</span>
                </>
              ) : (
                <>
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  <span>เพิ่มสมาชิกทีม</span>
                </>
              )}
            </button>
          </div>
        </form>
      </section>

      {/* Right Split Pane: Team Roster List */}
      <section className="space-y-4 xl:col-span-7 2xl:col-span-8">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] border border-[#E5E1E5] bg-white px-6 py-4 shadow-[0_8px_24px_-20px_rgba(42,34,43,0.12)]">
          <div>
            <h2
              ref={rosterHeadingRef}
              tabIndex={-1}
              className="font-display text-base font-semibold text-[#2A222B] focus:outline-none sm:text-lg"
            >
              รายชื่อสมาชิกทีมทั้งหมด{" "}
              <span className="font-display text-[#8A45A3] tabular-nums">
                ({members.length})
              </span>
            </h2>
            <p className="mt-0.5 text-xs leading-relaxed text-[#5E5560] sm:text-sm">
              เปิดแสดงบนหน้าเว็บหลัก{" "}
              <span className="font-semibold text-[#2A222B] tabular-nums">
                {visibleCount}/{members.length}
              </span>{" "}
              คน · กดลูกศรขึ้น/ลงเพื่อเรียงลำดับการ์ดบนหน้าเว็บ
            </p>
          </div>
        </div>

        {members.length === 0 ? (
          <div className="rounded-[24px] border border-dashed border-[#D5CED7] bg-white p-12 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F7EDFC] text-[#8A45A3]">
              <Users className="h-6 w-6" aria-hidden="true" />
            </div>
            <p className="font-display text-base font-semibold text-[#2A222B]">
              ยังไม่มีรายชื่อสมาชิกทีม
            </p>
            <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[#5E5560]">
              เมื่อยังไม่มีสมาชิกที่เปิดแสดง ส่วนรายชื่อสมาชิกทีมด้านล่างของหน้าเว็บหลักจะถูกซ่อนอัตโนมัติ
            </p>
            <button
              type="button"
              onClick={() => focusNameInput(true)}
              className="tf-btn-primary mt-5 inline-flex min-h-[44px] cursor-pointer items-center gap-2 px-5 py-2.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3]"
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              <span>เพิ่มสมาชิกคนแรก</span>
            </button>
          </div>
        ) : (
          <div className="space-y-3.5">
            {members.map((member, index) => {
              const isSelectedForEdit = editingId === member.id;
              const isBusy = busyId === member.id;

              return (
                <article
                  key={member.id}
                  className={`rounded-[24px] border p-4 transition-colors sm:p-5 ${
                    isSelectedForEdit
                      ? "border-[#8A45A3] bg-[#F7EDFC]/45 shadow-[0_12px_30px_-22px_rgba(138,69,163,0.35)]"
                      : member.isVisible
                        ? "border-[#E5E1E5] bg-white shadow-[0_10px_28px_-22px_rgba(42,34,43,0.14)]"
                        : "border-[#E5E1E5] bg-[#F5F3F6]/90"
                  }`}
                >
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                    {/* Left: Thumbnail + Details */}
                    <div className="flex min-w-0 flex-1 items-start gap-4">
                      <RosterMemberAvatar
                        name={member.name}
                        imageUrl={member.imageUrl}
                        isVisible={member.isVisible}
                      />

                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-display text-xs font-semibold text-[#5E5560] tabular-nums">
                            #{String(index + 1).padStart(2, "0")}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              member.isVisible
                                ? "bg-[#DCFCE7] text-[#15803D]"
                                : "bg-[#EFEBF0] text-[#5E5560]"
                            }`}
                          >
                            {member.isVisible ? "แสดงบนหน้าเว็บ" : "ซ่อนชั่วคราว"}
                          </span>
                          {member.department && (
                            <span className="rounded-full bg-[#F3E6F8] px-2.5 py-0.5 text-[11px] font-medium text-[#7A3B91]">
                              {member.department}
                            </span>
                          )}
                          {isSelectedForEdit && (
                            <span className="rounded-full bg-[#8A45A3] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                              กำลังแก้ไข
                            </span>
                          )}
                        </div>

                        <h3 className="font-display text-base font-semibold leading-[1.3] tracking-normal break-words text-[#2A222B]">
                          {member.name}
                        </h3>

                        <p className="text-sm leading-[1.55] tracking-normal break-words text-[#5E5560]">
                          {member.role}
                        </p>

                        {member.bio && (
                          <p className="line-clamp-2 text-xs leading-[1.6] tracking-normal text-[#5E5560]">
                            {member.bio}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Right / Bottom: Action Bar */}
                    <div className="flex flex-wrap items-center gap-1.5 border-t border-[#EFEBF0] pt-3 sm:shrink-0 sm:border-t-0 sm:pt-0">
                      <button
                        type="button"
                        onClick={() => handleMove(member.id, "up")}
                        disabled={index === 0 || reordering || busyId !== null}
                        aria-label={`เลื่อน ${member.name} ขึ้น`}
                        title="เลื่อนขึ้น"
                        className="flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-xl border border-[#E5E1E5] bg-white text-[#5E5560] transition-colors hover:bg-[#EFEBF0] hover:text-[#2A222B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3] disabled:cursor-not-allowed disabled:opacity-40 md:min-h-[38px] md:min-w-[38px]"
                      >
                        <ArrowUp className="h-4 w-4" aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleMove(member.id, "down")}
                        disabled={
                          index === members.length - 1 ||
                          reordering ||
                          busyId !== null
                        }
                        aria-label={`เลื่อน ${member.name} ลง`}
                        title="เลื่อนลง"
                        className="flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-xl border border-[#E5E1E5] bg-white text-[#5E5560] transition-colors hover:bg-[#EFEBF0] hover:text-[#2A222B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3] disabled:cursor-not-allowed disabled:opacity-40 md:min-h-[38px] md:min-w-[38px]"
                      >
                        <ArrowDown className="h-4 w-4" aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleVisibility(member)}
                        disabled={isBusy || reordering}
                        aria-label={
                          member.isVisible
                            ? `ซ่อน ${member.name} จากหน้าเว็บ`
                            : `แสดง ${member.name} บนหน้าเว็บ`
                        }
                        className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#E5E1E5] bg-white px-3 py-1.5 text-xs font-medium text-[#2A222B] transition-colors hover:bg-[#EFEBF0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3] disabled:cursor-not-allowed disabled:opacity-50 md:min-h-[38px]"
                      >
                        {isBusy ? (
                          <Loader2
                            className="h-3.5 w-3.5 animate-spin"
                            aria-hidden="true"
                          />
                        ) : member.isVisible ? (
                          <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>{member.isVisible ? "ซ่อน" : "แสดง"}</span>
                      </button>

                      <button
                        ref={(el) => {
                          if (el) {
                            rowActionRefs.current.set(member.id, el);
                          } else {
                            rowActionRefs.current.delete(member.id);
                          }
                        }}
                        type="button"
                        onClick={() => startEditing(member)}
                        disabled={isBusy || reordering}
                        aria-label={`แก้ไขข้อมูล ${member.name}`}
                        className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#E5E1E5] bg-white px-3 py-1.5 text-xs font-medium text-[#2A222B] transition-colors hover:border-[#A25FBA] hover:bg-[#F7EDFC] hover:text-[#7A3B91] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3] disabled:cursor-not-allowed disabled:opacity-50 md:min-h-[38px]"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>แก้ไข</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeleteTarget(member)}
                        disabled={isBusy || reordering}
                        aria-label={`ลบ ${member.name}`}
                        className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3 py-1.5 text-xs font-medium text-[#BE123C] transition-colors hover:bg-[#FFE4E6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3] disabled:cursor-not-allowed disabled:opacity-50 md:min-h-[38px]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>ลบ</span>
                      </button>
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
        title={
          deleteTarget
            ? `ยืนยันการลบสมาชิก "${deleteTarget.name}"`
            : "ยืนยันการลบสมาชิก"
        }
        description="ข้อมูลสมาชิกและรูปประจำตัวที่อัปโหลดไว้จะถูกลบออกจากระบบอย่างถาวร และไม่สามารถกู้คืนได้"
        confirmLabel="ลบสมาชิก"
        cancelLabel="ยกเลิก"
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
