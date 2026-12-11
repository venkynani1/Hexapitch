import { prisma } from "./db";
import { env } from "./env";
import { badRequest } from "./errors";
import { hmac, safeEqual } from "./crypto";

const ALLOWED: Record<string, string[]> = {
  SUBMISSION: ["application/pdf", "application/vnd.openxmlformats-officedocument.presentationml.presentation", "application/vnd.ms-powerpoint", "application/zip", "image/png", "image/jpeg", "text/plain", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
  RESOURCE: ["application/pdf", "application/vnd.openxmlformats-officedocument.presentationml.presentation", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "image/png", "image/jpeg"],
  IMAGE: ["image/png", "image/jpeg", "image/webp", "image/gif"],
};
const EXT: Record<string, RegExp> = { SUBMISSION: /\.(pdf|pptx?|zip|png|jpe?g|txt|docx)$/i, RESOURCE: /\.(pdf|pptx|docx|png|jpe?g)$/i, IMAGE: /\.(png|jpe?g|webp|gif)$/i };

function sniff(buf: Buffer): string | null {
  if (buf.subarray(0, 4).toString("hex") === "25504446") return "application/pdf";
  if (buf.subarray(0, 4).toString("hex") === "504b0304") return "zip"; // docx/pptx/zip
  if (buf.subarray(0, 8).toString("hex") === "89504e470d0a1a0a") return "image/png";
  if (buf.subarray(0, 3).toString("hex") === "ffd8ff") return "image/jpeg";
  if (buf.subarray(0, 4).toString() === "GIF8") return "image/gif";
  if (buf.subarray(0, 4).toString() === "RIFF" && buf.subarray(8, 12).toString() === "WEBP") return "image/webp";
  return null;
}

/** Validates type by extension, declared MIME and magic bytes, then stores the file. */
export async function storeFile(file: File, purpose: keyof typeof ALLOWED, ownerId: string) {
  if (file.size > env.maxUploadMb * 1024 * 1024) throw badRequest(`Files must be under ${env.maxUploadMb} MB`);
  if (!EXT[purpose].test(file.name)) throw badRequest("This file type isn't allowed");
  if (!ALLOWED[purpose].includes(file.type) && file.type !== "") throw badRequest("This file type isn't allowed");
  const buf = Buffer.from(await file.arrayBuffer());
  const kind = sniff(buf);
  const isText = file.type === "text/plain" && !buf.subarray(0, 512).includes(0);
  if (!isText && !kind) throw badRequest("File content doesn't match its type");
  if (kind === "zip" && !/\.(pptx|docx|zip)$/i.test(file.name)) throw badRequest("File content doesn't match its type");
  if (kind && kind !== "zip" && !file.type.startsWith(kind.split("/")[0]) && file.type !== kind) throw badRequest("File content doesn't match its type");
  if (env.storageDriver === "s3") throw badRequest("S3 storage is configured but the S3 adapter needs credentials — see docs/INTEGRATIONS.md");
  const safeName = file.name.replace(/[^\w.\- ]/g, "_").slice(0, 120);
  return prisma.storedFile.create({ data: { ownerId, name: safeName, mime: file.type || "application/octet-stream", size: file.size, driver: "db", data: buf, purpose }, select: { id: true, name: true, size: true, mime: true } });
}

/** Short-lived signed URL so files are never publicly enumerable. */
export function signedFileUrl(id: string, ttlSec = 600) {
  const exp = Math.floor(Date.now() / 1000) + ttlSec;
  return `/api/files/${id}?exp=${exp}&sig=${hmac(env.appSecret, `${id}.${exp}`)}`;
}

export function verifyFileSig(id: string, exp: string | null, sig: string | null) {
  if (!exp || !sig || Number(exp) < Date.now() / 1000) return false;
  return safeEqual(sig, hmac(env.appSecret, `${id}.${exp}`));
}
