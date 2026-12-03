import { z } from "zod";

export interface AppEnv {
  NODE_ENV: "development" | "test" | "production";
  DATABASE_URL: string;
  STORAGE_DRIVER: "local" | "vercel-blob";
  LOCAL_UPLOAD_DIR: string;
  BLOB_READ_WRITE_TOKEN?: string;
  APP_ORIGIN?: string;
  COOKIE_SECURE: boolean;
  ADMIN_USERNAME?: string;
  ADMIN_INITIAL_PASSWORD?: string;
}

function emptyToUndefined(value: string | undefined): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed.length === 0 ? undefined : trimmed;
}

const envSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    DATABASE_URL: z.string().trim().min(1, "DATABASE_URL is required"),
    STORAGE_DRIVER: z.enum(["local", "vercel-blob"]).default("local"),
    LOCAL_UPLOAD_DIR: z.string().trim().min(1).default("./uploads"),
    BLOB_READ_WRITE_TOKEN: z.string().trim().min(1).optional(),
    APP_ORIGIN: z
      .string()
      .trim()
      .refine(
        (value) => {
          try {
            const url = new URL(value);
            return url.protocol === "http:" || url.protocol === "https:";
          } catch {
            return false;
          }
        },
        { message: "APP_ORIGIN must be a valid http(s) URL" },
      )
      .optional(),
    COOKIE_SECURE: z.enum(["true", "false"]).optional(),
    ADMIN_USERNAME: z.string().trim().min(1).optional(),
    ADMIN_INITIAL_PASSWORD: z.string().min(1).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.STORAGE_DRIVER === "vercel-blob" && !data.BLOB_READ_WRITE_TOKEN) {
      ctx.addIssue({
        code: "custom",
        path: ["BLOB_READ_WRITE_TOKEN"],
        message:
          "BLOB_READ_WRITE_TOKEN is required when STORAGE_DRIVER is 'vercel-blob'",
      });
    }
  });

/**
 * Parses and validates raw environment variables into a typed AppEnv object.
 */
export function parseEnv(raw: Record<string, string | undefined>): AppEnv {
  const normalized = {
    NODE_ENV: emptyToUndefined(raw.NODE_ENV),
    DATABASE_URL: emptyToUndefined(raw.DATABASE_URL),
    STORAGE_DRIVER: emptyToUndefined(raw.STORAGE_DRIVER),
    LOCAL_UPLOAD_DIR: emptyToUndefined(raw.LOCAL_UPLOAD_DIR),
    BLOB_READ_WRITE_TOKEN: emptyToUndefined(raw.BLOB_READ_WRITE_TOKEN),
    APP_ORIGIN: emptyToUndefined(raw.APP_ORIGIN),
    COOKIE_SECURE: emptyToUndefined(raw.COOKIE_SECURE),
    ADMIN_USERNAME: emptyToUndefined(raw.ADMIN_USERNAME),
    ADMIN_INITIAL_PASSWORD:
      raw.ADMIN_INITIAL_PASSWORD && raw.ADMIN_INITIAL_PASSWORD.length > 0
        ? raw.ADMIN_INITIAL_PASSWORD
        : undefined,
  };

  const parsed = envSchema.safeParse(normalized);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${details}`);
  }

  const cookieSecure =
    parsed.data.COOKIE_SECURE !== undefined
      ? parsed.data.COOKIE_SECURE === "true"
      : parsed.data.NODE_ENV === "production";

  return {
    NODE_ENV: parsed.data.NODE_ENV,
    DATABASE_URL: parsed.data.DATABASE_URL,
    STORAGE_DRIVER: parsed.data.STORAGE_DRIVER,
    LOCAL_UPLOAD_DIR: parsed.data.LOCAL_UPLOAD_DIR,
    BLOB_READ_WRITE_TOKEN: parsed.data.BLOB_READ_WRITE_TOKEN,
    APP_ORIGIN: parsed.data.APP_ORIGIN,
    COOKIE_SECURE: cookieSecure,
    ADMIN_USERNAME: parsed.data.ADMIN_USERNAME,
    ADMIN_INITIAL_PASSWORD: parsed.data.ADMIN_INITIAL_PASSWORD,
  };
}

/**
 * Returns validated application environment variables from process.env.
 */
export function getEnv(): AppEnv {
  return parseEnv(process.env);
}
