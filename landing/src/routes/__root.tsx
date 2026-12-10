// The site's one document: the language, what a link preview says of it, the stylesheet and the fonts.
import { HeadContent, Outlet, Scripts, createRootRoute, useRouterState } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { normalizeLocale } from "../i18n";
import { site, siteMeta } from "../site.config";
import appCss from "../styles.css?url";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { name: "robots", content: "index, follow, max-image-preview:large" },
      { property: "og:type", content: "website" },
      { property: "og:image", content: `${site.url}/og.jpg` },
      { property: "og:image:type", content: "image/jpeg" },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:site_name", content: "Merit" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "theme-color", content: "#dce6f2" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", type: "image/png", sizes: "32x32", href: "/favicon-32.png" },
      { rel: "apple-touch-icon", sizes: "180x180", href: "/apple-touch-icon.png" },
      // the window in the first screen is drawn once these are in; asking for them first saves it a wait
      ...["Regular", "Medium", "SemiBold", "Bold"].map((weight) => ({
        rel: "preload",
        as: "font",
        type: "font/woff2",
        crossOrigin: "anonymous" as const,
        href: `/fonts/Inter-${weight}.woff2`,
      })),
    ],
  }),
  component: RootComponent,
});

function RootComponent() {
  return (
    <RootDocument>
      <Outlet />
    </RootDocument>
  );
}

function RootDocument({ children }: { children: ReactNode }) {
  const lang = useRouterState({
    select: (state) => normalizeLocale((state.location.search as Record<string, unknown> | undefined)?.lang),
  });

  return (
    <html lang={siteMeta[lang].htmlLang}>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}
