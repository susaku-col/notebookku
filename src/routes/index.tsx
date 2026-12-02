import { createFileRoute } from "@tanstack/react-router";

import { StudioShell } from "@/components/studio/studio-shell";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Studio Edukasi — Naskah, storyboard, animasi, dan video" },
      {
        name: "description",
        content: "Rancang video pembelajaran dari ide hingga naskah, storyboard, animasi edukasi 2D/3D, narasi, dan ekspor WebM.",
      },
      { property: "og:title", content: "Studio Edukasi — Naskah, storyboard, animasi, dan video" },
      {
        property: "og:description",
        content: "Rancang video pembelajaran dari ide hingga naskah, storyboard, animasi edukasi 2D/3D, narasi, dan ekspor WebM.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: StudioShell,
});
