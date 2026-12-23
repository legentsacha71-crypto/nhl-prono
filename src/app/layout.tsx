import type { Metadata, Viewport } from "next";
import { Archivo, Barlow_Semi_Condensed, Geist } from "next/font/google";
import "./globals.css";
import PushRegistration from "@/components/PushRegistration";
import AppUpdatePrompt from "@/components/AppUpdatePrompt";
import NativeLinks from "@/components/NativeLinks";
import HideNativeSplash from "@/components/HideNativeSplash";
import ServiceWorkerRegistration from "@/components/ServiceWorkerRegistration";
import NavigationOverlay from "@/components/NavigationOverlay";
import BottomNav from "@/components/BottomNav";
import PointsToast from "@/components/PointsToast";

// Barre du haut, barre du bas et logo.
const geist = Geist({
  variable: "--font-geist",
  subsets: ["latin"],
});

// Titres, gros chiffres et noms d'équipe, en version élargie (axe « wdth »),
// façon affiche de match.
const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  axes: ["wdth"],
});

// Tout le reste : étroite, elle fait tenir un long pseudo ou deux noms
// d'équipe sur une ligne sans descendre sous 14 px.
const barlow = Barlow_Semi_Condensed({
  variable: "--font-barlow",
  subsets: ["latin"],
  weight: ["500", "600"],
});

export const metadata: Metadata = {
  title: "La Nuit Hockey",
  description: "Pronostics de scores de hockey entre amis",
};

// viewport-fit=cover est nécessaire pour que env(safe-area-inset-top/bottom)
// retourne les vraies valeurs sur iOS (sinon TopBar/BottomNav se collent
// sous l'encoche / l'île dynamique et par-dessus la barre système).
//
// maximumScale=1 + userScalable=false : sans ça, Safari/WKWebView zoome
// automatiquement l'écran quand on tape dans un champ texte (comportement
// natif du navigateur pour les champs avec une police < 16px), et ce zoom
// ne se réinitialise pas toujours après avoir quitté le champ. On désactive
// le zoom pour se comporter comme une vraie appli native (cohérent avec le
// wrapper Capacitor), plutôt que de devoir passer tous les champs en 16px.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="fr"
      className={`${geist.variable} ${archivo.variable} ${barlow.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-sans">
        <HideNativeSplash />
        <PushRegistration />
        <AppUpdatePrompt />
        <NativeLinks />
        <ServiceWorkerRegistration />
        {children}
        <NavigationOverlay />
        <BottomNav />
        <PointsToast />
      </body>
    </html>
  );
}
