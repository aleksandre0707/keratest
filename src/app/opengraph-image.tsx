import { ImageResponse } from "next/og";

// Shown when a link to the site is shared. Latin wordmark only: the bundled
// font has no Georgian letters, and the image must build without network access.
export const alt = "kera.ge";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 80,
        background: "#1D4FD6",
        color: "#ffffff",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <div style={{ width: 22, height: 22, borderRadius: 22, background: "#ffffff" }} />
        <div style={{ width: 22, height: 22, borderRadius: 22, background: "#F2542D" }} />
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 48 }}>
        <div
          style={{
            width: 210,
            height: 210,
            borderRadius: 210,
            border: "22px solid #ffffff",
            display: "flex",
          }}
        />
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 148, fontWeight: 800, letterSpacing: -6, lineHeight: 1 }}>
            kera.ge
          </div>
          <div style={{ marginTop: 18, fontSize: 40, opacity: 0.85 }}>
            Home appliances · Georgia
          </div>
        </div>
      </div>
      <div
        style={{ display: "flex", height: 10, width: 180, borderRadius: 10, background: "#F2542D" }}
      />
    </div>,
    size,
  );
}
