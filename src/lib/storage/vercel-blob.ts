import crypto from "node:crypto";
import { BlobNotFoundError, del, put } from "@vercel/blob";
import { ALLOWED_IMAGE_EXTENSIONS } from "@/lib/security/upload-constants";
import type {
  StorageAdapter,
  StorageUploadOptions,
  StorageUploadResult,
} from "./types";

/**
 * Stores validated uploaded images in Vercel Blob storage (Stage 1 preview).
 */
export class VercelBlobStorageAdapter implements StorageAdapter {
  private readonly token: string;

  constructor(token: string) {
    if (!token || token.trim().length === 0) {
      throw new Error("BLOB_READ_WRITE_TOKEN is required for Vercel Blob storage");
    }
    this.token = token;
  }

  async upload(
    buffer: Buffer,
    options: StorageUploadOptions,
  ): Promise<StorageUploadResult> {
    if (!ALLOWED_IMAGE_EXTENSIONS.includes(options.ext)) {
      throw new Error(`Unsupported upload extension: ${options.ext}`);
    }

    const pathname = `showcase/${crypto.randomUUID().toLowerCase()}.${options.ext}`;
    const result = await put(pathname, buffer, {
      access: "public",
      contentType: options.mimeType,
      addRandomSuffix: false,
      token: this.token,
    });

    return {
      url: result.url,
      storageKey: result.url,
    };
  }

  async delete(storageKey: string): Promise<void> {
    if (!storageKey) {
      return;
    }
    try {
      await del(storageKey, { token: this.token });
    } catch (error) {
      if (
        (typeof BlobNotFoundError === "function" &&
          error instanceof BlobNotFoundError) ||
        (error instanceof Error && error.name === "BlobNotFoundError")
      ) {
        return;
      }
      throw error;
    }
  }
}
