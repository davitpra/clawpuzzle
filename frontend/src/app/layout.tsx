import type { Metadata } from "next";
import { Epilogue, Lato } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";
import { GoogleOAuthProvider } from "@react-oauth/google";
import { CartProvider } from "@/context/CartContext";
import { AuthProvider } from "@/context/AuthContext";
import { WhatsAppButton } from "@/features/whatsapp-contact";
import { SITE_URL } from "@/shared/config/seo";
import { AnalyticsIdentity } from "@/shared/lib/analytics/AnalyticsIdentity";
import { AnalyticsScripts } from "@/shared/lib/analytics/AnalyticsScripts";
import { PageViewTracker } from "@/shared/lib/analytics/PageViewTracker";
import { Toaster } from "@/shared/ui/Toaster";

// Epilogue es variable: sin `weight` next/font emite un solo @font-face con
// `font-weight: 100 900`, así que pesa un archivo en vez de cuatro y los pesos
// intermedios (font-semibold) salen exactos en vez de aproximarse al vecino.
const epilogue = Epilogue({
  variable: "--font-epilogue",
  subsets: ["latin"],
});

// Lato es estática: cada peso es un .woff2 aparte que se precarga, así que solo
// pedimos los que se usan (font-light no aparece en el código).
const lato = Lato({
  variable: "--font-lato",
  subsets: ["latin"],
  weight: ["400", "700", "900"],
});

// Material Symbols: solo los iconos que usa el código (~35 KB en vez de la
// fuente completa de ~1,1 MB), generado con `npm run icons:subset`. next/font
// lo sirve desde nuestro dominio con hash y lo precarga, así que no hace falta
// conectar a gstatic. `display: block`: mientras llega, el icono queda
// invisible en vez de mostrar la ligadura en crudo ("palette", "search"…).
// Sin fuente de respaldo métrica: no hay fuente de sistema que imite iconos.
const materialSymbols = localFont({
  src: "./fonts/material-symbols-outlined.woff2",
  variable: "--font-material-symbols",
  weight: "100 700",
  display: "block",
  adjustFontFallback: false,
});

export const metadata: Metadata = {
  metadataBase: SITE_URL,
  title: "ClawPuzzle",
  description: "Rompecabezas personalizados con el arte de tu mascota, impresos en MDF de 3 mm y enviados a todo Ecuador.",
  // Verificación del dominio clawpuzzle.com en Meta Business. Next la emite en
  // el HTML del servidor (Meta no acepta la etiqueta si la inyecta JS).
  verification: {
    other: {
      "facebook-domain-verification": "jhnn81ctg8smqwvzeqby3mbbog0zzr",
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // Las clases `.variable` van en <html>, no en <body>: `--font-display` y
    // `--font-body` se declaran en :root (@theme de globals.css) y un var()
    // dentro de una custom property se resuelve en el elemento donde se
    // declara. Con las clases en <body>, --font-lato no existía en :root, la
    // variable quedaba inválida y toda la web caía al sans del sistema.
    <html
      lang="es"
      className={`light ${epilogue.variable} ${lato.variable} ${materialSymbols.variable}`}
    >
      <body className="antialiased bg-background-light dark:bg-background-dark text-text-main font-body">
        <GoogleOAuthProvider
          clientId={process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? ""}
        >
          <AuthProvider>
            {/* Dentro de AuthProvider: AnalyticsIdentity identifica al
                usuario para Meta/GA4 (TRACKING.md, paso 4) con useAuth. */}
            <PageViewTracker />
            <AnalyticsIdentity />
            <CartProvider>{children}</CartProvider>
            <WhatsAppButton />
          </AuthProvider>
        </GoogleOAuthProvider>
        <Toaster />
        <AnalyticsScripts />
      </body>
    </html>
  );
}
