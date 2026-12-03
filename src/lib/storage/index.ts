import { getEnv } from "@/lib/env";
import { LocalStorageAdapter } from "./local";
import type { StorageAdapter } from "./types";
import { VercelBlobStorageAdapter } from "./vercel-blob";

export type {
  StorageAdapter,
  StorageUploadOptions,
  StorageUploadResult,
} from "./types";
export { LocalStorageAdapter } from "./local";
export { VercelBlobStorageAdapter } from "./vercel-blob";

/**
 * Returns the active StorageAdapter configured via `STORAGE_DRIVER`.
 */
export function getStorageAdapter(): StorageAdapter {
  const env = getEnv();
  if (env.STORAGE_DRIVER === "vercel-blob") {
    if (!env.BLOB_READ_WRITE_TOKEN) {
      throw new Error(
        "BLOB_READ_WRITE_TOKEN is required when STORAGE_DRIVER is 'vercel-blob'",
      );
    }
    return new VercelBlobStorageAdapter(env.BLOB_READ_WRITE_TOKEN);
  }

  return new LocalStorageAdapter(env.LOCAL_UPLOAD_DIR);
}
