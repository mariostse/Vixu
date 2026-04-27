import { ImageResponse } from "next/og";
import { SITE_DESCRIPTION, SITE_NAME, SITE_TAGLINE } from "@/lib/seo/site";

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          alignItems: "center",
          background: "#111827",
          color: "#F9FAFB",
          display: "flex",
          height: "100%",
          justifyContent: "center",
          padding: 72,
          width: "100%",
        }}
      >
        <div
          style={{
            border: "1px solid rgba(238,250,148,0.35)",
            borderRadius: 36,
            display: "flex",
            flexDirection: "column",
            gap: 28,
            padding: 56,
            width: "100%",
          }}
        >
          <div
            style={{
              alignItems: "center",
              display: "flex",
              gap: 18,
              fontSize: 36,
              fontWeight: 700,
            }}
          >
            <div
              style={{
                alignItems: "center",
                background: "#EEFA94",
                borderRadius: 18,
                color: "#111827",
                display: "flex",
                height: 64,
                justifyContent: "center",
                width: 64,
              }}
            >
              V
            </div>
            {SITE_NAME}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <p
              style={{
                color: "#EEFA94",
                fontSize: 30,
                letterSpacing: 3,
                margin: 0,
                textTransform: "uppercase",
              }}
            >
              {SITE_TAGLINE}
            </p>
            <h1
              style={{
                fontSize: 72,
                lineHeight: 1.02,
                margin: 0,
                maxWidth: 900,
              }}
            >
              Generate marketing visuals from product URLs
            </h1>
            <p
              style={{
                color: "#D1D5DB",
                fontSize: 30,
                lineHeight: 1.35,
                margin: 0,
                maxWidth: 900,
              }}
            >
              {SITE_DESCRIPTION}
            </p>
          </div>
        </div>
      </div>
    ),
    size,
  );
}
