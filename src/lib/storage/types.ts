import type {
  AllowedImageExtension,
  AllowedImageMimeType,
} from "@/lib/security/upload-constants";

export interface StorageUploadOptions {
  mimeType: AllowedImageMimeType;
  ext: AllowedImageExtension;
}

export interface StorageUploadResult {
  url: string;
  storageKey: string;
}

export interface StorageAdapter {
  upload(
    buffer: Buffer,
    options: StorageUploadOptions,
  ): Promise<StorageUploadResult>;
  delete(storageKey: string): Promise<void>;
}
