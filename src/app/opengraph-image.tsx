import { ImageResponse } from "next/og";
import { BRAND_NAME, BRAND_TAGLINE_KZ } from "@/config/brand";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = `${BRAND_NAME} — ${BRAND_TAGLINE_KZ}`;

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background: "#F4F8FB",
          position: "relative",
        }}
      >
        {/* Ненавязчивый орнамент қошқар мүйіз в правом нижнем углу */}
        <svg
          width="420"
          height="168"
          viewBox="0 0 120 48"
          fill="none"
          style={{ position: "absolute", right: 56, bottom: 48, opacity: 0.14 }}
        >
          <path d="M60 44V22M60 22c0-9-7-16-16-16s-16 7-16 16 7 14 14 14 12-5 12-11-4-9-9-9-8 3-8 7 3 6 6 6" stroke="#1479B8" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M60 22c0-9 7-16 16-16s16 7 16 16-7 14-14 14-12-5-12-11 4-9 9-9 8 3 8 7-3 6-6 6" stroke="#1479B8" strokeWidth="2.5" strokeLinecap="round" />
        </svg>

        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <div
            style={{
              width: 96,
              height: 96,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: "linear-gradient(135deg, #2E96D4 0%, #0F628F 100%)",
              borderRadius: 26,
            }}
          >
            <svg width="66" height="66" viewBox="0 0 48 48" fill="none">
              <path d="M15 15v13c0 5.2 4.1 9 9 9s9-3.8 9-9V15" stroke="#FFFFFF" strokeWidth="3.6" strokeLinecap="round" fill="none" />
              <path d="M13.5 28.5c3.6-1.6 7.1-1.6 10.5 0 3.4-1.6 6.9-1.6 10.5 0v6.2c-3.6-1.6-7.1-1.6-10.5 0-3.4-1.6-6.9-1.6-10.5 0z" fill="#FFFFFF" />
              <path d="M24 8.5c2.4 2.9 3.6 4.9 3.6 6.5a3.6 3.6 0 0 1-7.2 0c0-1.6 1.2-3.6 3.6-6.5z" fill="#F5B83D" />
            </svg>
          </div>
          <div style={{ display: "flex", fontSize: 60, color: "#0F2236", letterSpacing: -1.5 }}>
            <span style={{ fontWeight: 800 }}>Ustaz</span>
            <span style={{ fontWeight: 500 }}>Lab</span>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ display: "flex", fontSize: 52, fontWeight: 800, color: "#0F2236", letterSpacing: -1.2, maxWidth: 900, lineHeight: 1.15 }}>
            {BRAND_TAGLINE_KZ}
          </div>
          <div style={{ display: "flex", fontSize: 28, color: "#4A6076", maxWidth: 860, lineHeight: 1.4 }}>
            ҚМЖ · Ашық сабақ · Презентация · Тапсырма · Тест · Ойындар
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{ width: 44, height: 6, borderRadius: 3, background: "#F5B83D" }} />
          <div style={{ fontSize: 24, fontWeight: 600, color: "#0F628F" }}>{BRAND_NAME}</div>
        </div>
      </div>
    ),
    size,
  );
}
