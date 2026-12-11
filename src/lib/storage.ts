// Storage abstraction supporting both Cloudflare R2 and Backblaze B2

// B2 credentials (from environment, never committed to repo)
const B2_APP_KEY = process.env.B2_APP_KEY || "";
const B2_ACCOUNT_ID = process.env.B2_ACCOUNT_ID || "";
const B2_BUCKET_NAME = process.env.B2_BUCKET_NAME || "nexum-store-storage";

// R2 credentials (from environment, never committed to repo)
const R2_BINDING = process.env.R2_BINDING || "";
const R2_BUCKET = process.env.R2_BUCKET || "nexum-store-media";

// MIME validation
const ALLOWED_IMAGE_MIMES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const ALLOWED_PROOF_MIMES = [...ALLOWED_IMAGE_MIMES, "application/pdf"];
const MAX_IMAGE_SIZE = 2 * 1024 * 1024; // 2MB
const MAX_PROOF_SIZE = 5 * 1024 * 1024; // 5MB

/** Validate upload */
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

/** Sanitize filename */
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

/** Upload to B2 */
export async function uploadToB2(
  file: File | Blob,
  folder: string,
  mimeType?: string
): Promise<{ key: string; size: number; publicUrl?: string }> {
  const key = sanitizeKey(file.name || "upload", folder);
  const fileBlob = typeof file === "File" ? file : new Blob([file]);
  
  // Use B2 API directly
  const b2url = `https://api.backblazeb2.com/b2api/v2/b2_upload_file`;
  
  // Get authorization token
  const authString = `${process.env.B2_APP_KEY}:`;
  const authBase64 = Buffer.from(authString).toString("base64");
  
  const metadata = {
    "X-B2-File-Name": file.name || "upload",
    "X-B2-Content-Type": mimeType || "application/octet-stream",
  };
  
  const response = await fetch(b2url, {
    method: "POST",
    headers: {
      Authorization: `Basic ${authBase64}`,
      ...metadata,
    },
    body: fileBlob,
  });
  
  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(`B2 upload failed: ${errorData.error}`); 
  }
  
  const responseData = await response.json();
  const publicUrl = `https://${process.env.B2_BUCKET_NAME}.s3.${process.env.B2_ACCOUNT_ID}.backblazeb2.com/${key}`;
  
  return {
    key,
    size: fileBlob.size,
    publicUrl,
  };
}

/** Get download URL (private) */
export async function getDownloadUrl(key: string, expirationMinutes = 60): Promise<string> {
  const b2url = `https://api.backblazeb2.com/b2api/v2/b2_get_download_authorization`;
  
  const response = await fetch(b2url, {
    method: "POST",
    headers: {
      Authorization: `${process.env.B2_APP_KEY}:`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      bucketId: process.env.B2_BUCKET_NAME,
      fileNameDownloaded: key,
      expiresIn: expirationMinutes * 60,
    }),
  });
  
  if (!response.ok) {
    throw new Error("Failed to get download authorization");
  }
  
  const data = await response.json();
  return data.downloadUrl;
}

/** Delete from B2 */
export async function deleteFromB2(key: string): Promise<void> {
  const b2url = `https://api.backblazeb2.com/b2api/v2/b2_delete_file`;
  
  const authString = `${process.env.B2_APP_KEY}:`;
  const authBase64 = Buffer.from(authString).toString("base64");
  
  const response = await fetch(b2url, {
    method: "POST",
    headers: {
      Authorization: `Basic ${authBase64}`,
    },
    body: JSON.stringify({
      bucketName: process.env.B2_BUCKET_NAME,
      fileName: key,
    }),
  });
  
  if (!response.ok) {
    throw new Error("B2 delete failed");
  }
}

/** R2 fallback upload (if R2 is configured) */
export async function uploadToR2(
  file: File | Blob,
  folder: string,
  mimeType?: string
): Promise<{ key: string; size: number; publicUrl?: string }> {
  // If R2 is not configured, fall back to B2
  if (!process.env.R2_BINDING) {
    return uploadToB2(file, folder, mimeType);
  }
  
  // Actual R2 upload would go here
  // For now, fall back to B2
  return uploadToB2(file, folder, mimeType);
}

/** Determine which storage to use */
export function useStorage() {
  const hasR2 = !!process.env.R2_BINDING && process.env.R2_BINDING !== "placeholder";
  const hasB2 = !!process.env.B2_APP_KEY && !!process.env.B2_ACCOUNT_ID;
  
  if (hasB2 && !hasR2) return "b2";
  if (hasR2 && !hasB2) return "r2";
  if (hasB2 && hasR2) return "b2-preferred";
  return "none";
}
