import { route } from "@/lib/api";
import { badRequest } from "@/lib/errors";
import { storeFile } from "@/lib/storage";
import { rateLimit } from "@/lib/rate-limit";

export const POST = route(async ({ req, actor }) => {
  await rateLimit(`upload:${actor.id}`, 20, 3600);
  const fd = await req.formData();
  const file = fd.get("file");
  const purpose = String(fd.get("purpose") ?? "SUBMISSION");
  if (!(file instanceof File)) throw badRequest("No file");
  if (!["SUBMISSION", "RESOURCE", "IMAGE"].includes(purpose)) throw badRequest("Invalid purpose");
  if (purpose !== "SUBMISSION" && actor.role === "CANDIDATE") throw badRequest("Invalid purpose");
  return storeFile(file, purpose as "SUBMISSION", actor.id);
});
