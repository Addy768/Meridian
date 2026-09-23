import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#050507" }}>
        <svg width="120" height="120" viewBox="0 0 24 24" fill="none">
          <circle cx="12" cy="12" r="8" stroke="#7fa8ff" strokeOpacity=".6" />
          <line x1="12" y1="2.5" x2="12" y2="21.5" stroke="#dce9ff" strokeWidth="1.5" />
          <circle cx="12" cy="9" r="2.2" fill="#3d6bff" />
        </svg>
      </div>
    ),
    size,
  );
}
