import { env } from "@/lib/env";

/** remove.bg — optional; ~$0.20/image per technical spec. */
export async function removeBackground(imageUrl: string): Promise<Buffer | null> {
  const key = env.removeBgApiKey();
  if (!key) return null;

  const formData = new FormData();
  formData.append("image_url", imageUrl);
  formData.append("size", "auto");

  const res = await fetch("https://api.remove.bg/v1.0/removebg", {
    method: "POST",
    headers: { "X-Api-Key": key },
    body: formData,
  });

  if (!res.ok) {
    return null;
  }

  return Buffer.from(await res.arrayBuffer());
}
