import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const { mockPut, mockDel } = vi.hoisted(() => ({
  mockPut: vi.fn(),
  mockDel: vi.fn(),
}));

vi.mock("@vercel/blob", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@vercel/blob")>();
  return {
    ...actual,
    put: mockPut,
    del: mockDel,
  };
});

import { BlobNotFoundError } from "@vercel/blob";
import {
  LocalStorageAdapter,
  VercelBlobStorageAdapter,
  getStorageAdapter,
} from "@/lib/storage";

describe("storage adapters", () => {
  const originalEnv = { ...process.env };
  const tempDirs: string[] = [];

  async function makeTempDir(): Promise<string> {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), "cc-storage-test-"));
    tempDirs.push(dir);
    return dir;
  }

  beforeEach(() => {
    vi.clearAllMocks();
    process.env = {
      ...originalEnv,
      DATABASE_URL: "postgresql://postgres:postgres@localhost:5432/commucenter",
      NODE_ENV: "test",
    };
  });

  afterEach(async () => {
    process.env = { ...originalEnv };
    await Promise.all(
      tempDirs.splice(0).map((dir) => fs.rm(dir, { recursive: true, force: true })),
    );
  });

  test("LocalStorageAdapter writes UUID file inside uploadDir, deletes cleanly, and ignores ENOENT", async () => {
    const uploadDir = await makeTempDir();
    const adapter = new LocalStorageAdapter(uploadDir);
    const payload = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

    const uploaded = await adapter.upload(payload, {
      mimeType: "image/png",
      ext: "png",
    });

    expect(uploaded.storageKey).toMatch(/^[a-f0-9-]{36}\.png$/);
    expect(uploaded.url).toBe(`/api/uploads/${uploaded.storageKey}`);

    const writtenPath = path.join(uploadDir, uploaded.storageKey);
    const savedBytes = await fs.readFile(writtenPath);
    expect(savedBytes.equals(payload)).toBe(true);

    await adapter.delete(uploaded.storageKey);
    await expect(fs.stat(writtenPath)).rejects.toThrow();

    // Deleting an already-removed file must ignore ENOENT cleanly
    await expect(adapter.delete(uploaded.storageKey)).resolves.toBeUndefined();
  });

  test("LocalStorageAdapter rejects path traversal attempts on delete", async () => {
    const baseDir = await makeTempDir();
    const uploadDir = path.join(baseDir, "uploads");
    await fs.mkdir(uploadDir, { recursive: true });
    const outsideFile = path.join(baseDir, "secret.txt");
    await fs.writeFile(outsideFile, "keep-me", "utf8");

    const adapter = new LocalStorageAdapter(uploadDir);
    await expect(adapter.delete("../secret.txt")).rejects.toThrow();
    expect(await fs.readFile(outsideFile, "utf8")).toBe("keep-me");
  });

  test("VercelBlobStorageAdapter delegates upload/delete to mocked @vercel/blob put and del", async () => {
    mockPut.mockResolvedValueOnce({
      url: "https://store123.public.blob.vercel-storage.com/showcase/mock.webp",
      pathname: "showcase/mock.webp",
      contentType: "image/webp",
      contentDisposition: "inline",
      downloadUrl: "https://store123.public.blob.vercel-storage.com/showcase/mock.webp?download=1",
    });
    mockDel.mockResolvedValueOnce(undefined);

    const adapter = new VercelBlobStorageAdapter("vercel_blob_rw_test_token");
    const payload = Buffer.from("RIFF1234WEBP");

    const uploaded = await adapter.upload(payload, {
      mimeType: "image/webp",
      ext: "webp",
    });

    expect(mockPut).toHaveBeenCalledTimes(1);
    const [pathname, body, options] = mockPut.mock.calls[0];
    expect(pathname).toMatch(/^showcase\/[a-f0-9-]{36}\.webp$/);
    expect(body).toBe(payload);
    expect(options).toEqual({
      access: "public",
      contentType: "image/webp",
      addRandomSuffix: false,
      token: "vercel_blob_rw_test_token",
    });
    expect(uploaded).toEqual({
      url: "https://store123.public.blob.vercel-storage.com/showcase/mock.webp",
      storageKey: "https://store123.public.blob.vercel-storage.com/showcase/mock.webp",
    });

    await adapter.delete(uploaded.storageKey);
    expect(mockDel).toHaveBeenCalledWith(uploaded.storageKey, {
      token: "vercel_blob_rw_test_token",
    });

    // Real @vercel/blob BlobNotFoundError has name === "Error" and must be ignored cleanly
    const notFoundErr = new BlobNotFoundError();
    expect(notFoundErr.name).toBe("Error");
    mockDel.mockRejectedValueOnce(notFoundErr);
    await expect(
      adapter.delete("https://store123.public.blob.vercel-storage.com/missing.webp"),
    ).resolves.toBeUndefined();

    // Non-not-found errors must still propagate
    mockDel.mockRejectedValueOnce(new Error("network failure"));
    await expect(
      adapter.delete("https://store123.public.blob.vercel-storage.com/fail.webp"),
    ).rejects.toThrow("network failure");
  });

  test("getStorageAdapter selects adapter from STORAGE_DRIVER env", async () => {
    const uploadDir = await makeTempDir();
    process.env.STORAGE_DRIVER = "local";
    process.env.LOCAL_UPLOAD_DIR = uploadDir;
    expect(getStorageAdapter()).toBeInstanceOf(LocalStorageAdapter);

    process.env.STORAGE_DRIVER = "vercel-blob";
    process.env.BLOB_READ_WRITE_TOKEN = "vercel_blob_rw_test_token";
    expect(getStorageAdapter()).toBeInstanceOf(VercelBlobStorageAdapter);
  });
});
