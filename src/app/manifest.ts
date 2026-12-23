import type { MetadataRoute } from "next";
import { STORE } from "@/lib/store";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${STORE.name} — ${STORE.tagline}`,
    short_name: STORE.name,
    lang: "ka",
    start_url: "/",
    display: "browser",
    background_color: "#ffffff",
    theme_color: "#1D4FD6",
    icons: [{ src: "/icon.svg", type: "image/svg+xml", sizes: "any" }],
  };
}
