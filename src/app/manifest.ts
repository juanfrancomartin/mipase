import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "MiPase", short_name: "MiPase", lang: "es-AR", start_url: "/", display: "standalone",
    background_color: "#eef0f4", theme_color: "#2f3fc4",
    icons: [
      { src: "/icono-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icono-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
