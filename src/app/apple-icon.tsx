import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #2E96D4 0%, #0F628F 100%)",
          borderRadius: 40,
        }}
      >
        <svg width="120" height="120" viewBox="0 0 48 48" fill="none">
          <path d="M15 15v13c0 5.2 4.1 9 9 9s9-3.8 9-9V15" stroke="#FFFFFF" strokeWidth="3.6" strokeLinecap="round" fill="none" />
          <path d="M13.5 28.5c3.6-1.6 7.1-1.6 10.5 0 3.4-1.6 6.9-1.6 10.5 0v6.2c-3.6-1.6-7.1-1.6-10.5 0-3.4-1.6-6.9-1.6-10.5 0z" fill="#FFFFFF" />
          <path d="M24 8.5c2.4 2.9 3.6 4.9 3.6 6.5a3.6 3.6 0 0 1-7.2 0c0-1.6 1.2-3.6 3.6-6.5z" fill="#F5B83D" />
        </svg>
      </div>
    ),
    size,
  );
}
