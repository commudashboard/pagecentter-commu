import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import {
  ALLOWED_IMAGE_EXTENSIONS,
  type AllowedImageExtension,
} from "@/lib/security/upload-constants";
import type {
  StorageAdapter,
  StorageUploadOptions,
  StorageUploadResult,
} from "./types";

export const SAFE_UPLOAD_FILENAME_REGEX = /^[a-f0-9-]{36}\.(jpg|png|webp)$/;

/**
 * Resolves a validated UUID image filename strictly inside `uploadDir`,
 * rejecting invalid patterns or path traversal attempts.
 */
export function resolveContainedUploadPath(
  uploadDir: string,
  filename: string,
): { ok: true; filePath: string; ext: AllowedImageExtension } | { ok: false } {
  if (!SAFE_UPLOAD_FILENAME_REGEX.test(filename)) {
    return { ok: false };
  }

  const baseDir = path.resolve(uploadDir);
  const targetPath = path.resolve(baseDir, filename);
  const relative = path.relative(baseDir, targetPath);

  if (
    relative !== filename ||
    relative.startsWith("..") ||
    path.isAbsolute(relative)
  ) {
    return { ok: false };
  }

  const ext = filename.split(".").pop() as AllowedImageExtension;
  return { ok: true, filePath: targetPath, ext };
}

/**
 * Stores validated uploaded images on local filesystem (dev & Docker volumes)
 * using random UUID filenames and strict directory containment checks.
 */
export class LocalStorageAdapter implements StorageAdapter {
  private readonly uploadDir: string;

  constructor(uploadDir: string) {
    if (!uploadDir || uploadDir.trim().length === 0) {
      throw new Error("LOCAL_UPLOAD_DIR must not be empty");
    }
    this.uploadDir = uploadDir;
  }

  async upload(
    buffer: Buffer,
    options: StorageUploadOptions,
  ): Promise<StorageUploadResult> {
    if (!ALLOWED_IMAGE_EXTENSIONS.includes(options.ext)) {
      throw new Error(`Unsupported upload extension: ${options.ext}`);
    }

    const storageKey = `${crypto.randomUUID().toLowerCase()}.${options.ext}`;
    const resolved = resolveContainedUploadPath(this.uploadDir, storageKey);
    if (!resolved.ok) {
      throw new Error("Generated invalid local upload path");
    }

    await fs.mkdir(path.resolve(this.uploadDir), { recursive: true });
    await fs.writeFile(resolved.filePath, buffer, { flag: "wx" });

    return {
      url: `/api/uploads/${storageKey}`,
      storageKey,
    };
  }

  async delete(storageKey: string): Promise<void> {
    const resolved = resolveContainedUploadPath(this.uploadDir, storageKey);
    if (!resolved.ok) {
      throw new Error("Invalid local storageKey");
    }

    try {
      await fs.unlink(resolved.filePath);
    } catch (error) {
      if ((error as NodeJS.ErrnoException)?.code === "ENOENT") {
        return;
      }
      throw error;
    }
  }
}
