import { ImageResponse } from "next/og";

export const alt = "PixelMart — Digital Marketplace";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Social preview card (B11), generated at build/request time. */
export default function Image() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        padding: "80px",
        backgroundColor: "#171B32",
        color: "#FFFFFF",
        fontFamily: "sans-serif",
      }}
    >
      <div style={{ fontSize: 92, fontWeight: 700, letterSpacing: -2 }}>
        PixelMart
      </div>
      <div style={{ fontSize: 40, color: "#A99AFF", marginTop: 8 }}>
        Digital Marketplace
      </div>
      <div
        style={{
          fontSize: 28,
          color: "#C9CDDD",
          marginTop: 28,
          maxWidth: 820,
          lineHeight: 1.4,
        }}
      >
        UI kits, icon packs, templates, fonts and mockups from independent
        creators.
      </div>
      <div style={{ fontSize: 24, color: "#65D8C0", marginTop: 44 }}>
        Buy securely · Download instantly
      </div>
    </div>,
    size,
  );
}
