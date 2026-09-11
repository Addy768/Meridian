import { ImageResponse } from "next/og";

export const alt = "Meridian: find where life fits";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  const rings = [520, 400, 280];
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "radial-gradient(circle at 50% 55%, #0f1c4d 0%, #050507 62%)",
          color: "#dce9ff",
          position: "relative",
        }}
      >
        {rings.map((d) => (
          <div
            key={d}
            style={{
              position: "absolute",
              width: d,
              height: d,
              borderRadius: "50%",
              border: "1px solid rgba(127,168,255,0.25)",
              top: 315 - d / 2,
              left: 600 - d / 2,
            }}
          />
        ))}
        <div style={{ fontSize: 22, letterSpacing: 6, color: "#8592b3", textTransform: "uppercase" }}>Cost of living · 160 cities</div>
        <div style={{ fontSize: 148, fontWeight: 600, letterSpacing: -6, marginTop: 8 }}>Meridian</div>
        <div style={{ fontSize: 34, color: "#b8c6e6", marginTop: 8 }}>Find where life fits.</div>
      </div>
    ),
    size,
  );
}
