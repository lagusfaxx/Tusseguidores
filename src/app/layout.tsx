import type { Metadata, Viewport } from "next";
import Script from "next/script";
import localFont from "next/font/local";
import "./globals.css";

// Títulos. El archivo va en el repo: el build no depende de Google Fonts.
const display = localFont({
  src: "./fonts/bricolage-grotesque.woff2",
  variable: "--font-bricolage",
  weight: "200 800",
  display: "swap",
});
import { getSettings } from "@/lib/settings";
import { jsonLd, organizationLd, siteUrl, websiteLd } from "@/lib/seo";

export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  const s = getSettings();
  return {
    metadataBase: new URL(siteUrl()),
    title: {
      default: s.seo_home_title,
      template: `%s | ${s.site_name}`,
    },
    description: s.seo_home_description,
    applicationName: s.site_name,
    authors: [{ name: s.site_name }],
    creator: s.site_name,
    verification: s.google_site_verification ? { google: s.google_site_verification } : undefined,
    formatDetection: { telephone: false },
    // Google toma el ícono de los resultados de aquí: pide PNG o ICO cuadrado,
    // múltiplo de 48 px. El SVG va al final, para los navegadores.
    icons: {
      icon: [
        { url: "/favicon.ico", sizes: "48x48" },
        { url: "/icon-96.png", sizes: "96x96", type: "image/png" },
        { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
        { url: "/icon.svg", type: "image/svg+xml" },
      ],
      apple: "/apple-touch-icon.png",
    },
    manifest: "/site.webmanifest",
    alternates: { canonical: siteUrl() },
  };
}

export const viewport: Viewport = {
  themeColor: "#09090e",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const s = getSettings();
  return (
    <html lang="es-CL" className={display.variable}>
      <body className="min-h-screen bg-ink-950 antialiased">
        <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd([organizationLd(), websiteLd()])} />
        {children}
        {s.google_analytics_id ? (
          <>
            <Script
              src={`https://www.googletagmanager.com/gtag/js?id=${s.google_analytics_id}`}
              strategy="afterInteractive"
            />
            <Script id="ga" strategy="afterInteractive">
              {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${s.google_analytics_id}');`}
            </Script>
          </>
        ) : null}
      </body>
    </html>
  );
}
