import type { MetadataRoute } from "next";

/** Web app manifest: lets phones install the portal to the home screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "EzPath Client Portal",
    short_name: "EzPath",
    description: "Secure access to your EzPath client workspace.",
    start_url: "/",
    display: "standalone",
    background_color: "#f7f9ff",
    theme_color: "#ffffff",
    icons: [
      { src: "/icon.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/apple-icon.png", sizes: "180x180", type: "image/png" },
    ],
  };
}
