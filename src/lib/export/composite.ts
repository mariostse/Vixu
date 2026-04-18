import sharp from "sharp";
import type { CreativeBrief } from "@/types/database";

// Satori + sharp (pixel-perfect overlays) can replace this SVG path later — see technical spec.

const ratioMap: Record<string, { w: number; h: number }> = {
  "1:1": { w: 1080, h: 1080 },
  "4:5": { w: 1080, h: 1350 },
  "9:16": { w: 1080, h: 1920 },
  "16:9": { w: 1920, h: 1080 },
};

function escapeXml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function renderCompositePng(input: {
  heroUrl: string | null;
  brief: CreativeBrief;
  templateId: string;
}): Promise<Buffer> {
  const dims =
    ratioMap[input.brief.aspect_ratio] ?? ratioMap["1:1"];
  const { w, h } = dims;

  let base: sharp.Sharp;
  try {
    if (input.heroUrl) {
      const res = await fetch(input.heroUrl, {
        next: { revalidate: 0 },
      });
      if (res.ok) {
        const buf = Buffer.from(await res.arrayBuffer());
        base = sharp(buf).resize(w, h, { fit: "cover" });
      } else {
        throw new Error("bad response");
      }
    } else {
      throw new Error("no hero");
    }
  } catch {
    base = sharp({
      create: {
        width: w,
        height: h,
        channels: 3,
        background: { r: 245, g: 245, b: 248 },
      },
    });
  }

  const headline = escapeXml(
    input.brief.overlay_copy.headline.slice(0, 80),
  );
  const sub =
    input.brief.overlay_copy.subhead?.slice(0, 100) ?? "";
  const subEscaped = sub ? escapeXml(sub) : "";

  const gradient = Buffer.from(
    `<svg width="${w}" height="${h}">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#000000" stop-opacity="0"/>
          <stop offset="100%" stop-color="#000000" stop-opacity="0.55"/>
        </linearGradient>
      </defs>
      <rect width="100%" height="100%" fill="url(#g)"/>
    </svg>`,
  );

  const accent =
    input.templateId === "bold"
      ? "#2563eb"
      : input.templateId === "luxury"
        ? "#c4a574"
        : "#0f172a";

  const textSvg = Buffer.from(
    `<svg width="${w}" height="${h}">
      <text x="48" y="${h - 140}" font-family="system-ui, sans-serif" font-size="52" font-weight="700" fill="white">${headline}</text>
      ${
        subEscaped
          ? `<text x="48" y="${h - 72}" font-family="system-ui, sans-serif" font-size="28" fill="rgba(255,255,255,0.9)">${subEscaped}</text>`
          : ""
      }
      <rect x="48" y="${h - 52}" width="220" height="44" rx="8" fill="${accent}"/>
      <text x="108" y="${h - 22}" font-family="system-ui, sans-serif" font-size="22" font-weight="600" fill="white" text-anchor="middle">${escapeXml(input.brief.CTA_chip.slice(0, 16))}</text>
    </svg>`,
  );

  const composed = await base
    .composite([
      { input: gradient, gravity: "south" },
      { input: textSvg, gravity: "south" },
    ])
    .png()
    .toBuffer();

  return composed;
}
