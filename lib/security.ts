import { createHash } from "crypto";

export function hashValue(value: string | null | undefined): string | null {
  if (!value) return null;

  return createHash("sha256").update(value).digest("hex");
}

export function getClientIp(headers: Headers): string | null {
  const forwardedFor = headers.get("x-forwarded-for");

  if (forwardedFor) {
    return forwardedFor.split(",")[0]?.trim() || null;
  }

  return (
    headers.get("x-real-ip") ||
    headers.get("cf-connecting-ip") ||
    headers.get("true-client-ip") ||
    null
  );
}
