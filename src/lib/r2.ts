// R2 media utility - simplified for development
const ALLOWED_IMAGE_MIMES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const ALLOWED_PROOF_MIMES = [...ALLOWED_IMAGE_MIMES, "application/pdf"];
const MAX_IMAGE_SIZE = 2 * 1024 * 1024; // 2MB
const MAX_PROOF_SIZE = 5 * 1024 * 1024; // 5MB

export function validateUpload(mimeType: string, sizeBytes: number, isPaymentProof: boolean) {
  const allowedMimes = isPaymentProof ? ALLOWED_PROOF_MIMES : ALLOWED_IMAGE_MIMES;
  const maxSize = isPaymentProof ? MAX_PROOF_SIZE : MAX_IMAGE_SIZE;

  if (!allowedMimes.includes(mimeType)) {
    throw new Error(`Unsupported file type: ${mimeType}`);
  }
  if (sizeBytes > maxSize) {
    throw new Error(`File too large. Max ${Math.round(maxSize / 1024 / 1024)}MB`);
  }
  if (sizeBytes === 0) {
    throw new Error("Empty file");
  }

  return true;
}

export function sanitizeKey(originalName: string, prefix: string) {
  const ext = originalName.includes(".")
    ? `.${originalName.split(".").pop()?.toLowerCase()}`
    : "";
  const safeExt = [".jpg", ".jpeg", ".png", ".webp", ".gif", ".pdf"].includes(ext)
    ? ext
    : ".bin";
  const id = crypto.randomUUID().replace(/-/g, "");
  return `${prefix}/${id}${safeExt}`;
}
