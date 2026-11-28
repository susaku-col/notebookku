import { createFileRoute } from "@tanstack/react-router";

import { StudioShell } from "@/components/studio/studio-shell";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Studio Edukasi — Naskah, storyboard, dan narasi" },
      {
        name: "description",
        content: "Rancang video pembelajaran dari ide hingga naskah, storyboard, editor narasi, dan ekspor PDF.",
      },
      { property: "og:title", content: "Studio Edukasi — Naskah, storyboard, dan narasi" },
      {
        property: "og:description",
        content: "Rancang video pembelajaran dari ide hingga naskah, storyboard, editor narasi, dan ekspor PDF.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: StudioShell,
});
