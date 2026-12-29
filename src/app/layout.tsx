import type { Metadata, Viewport } from "next";
import { Barlow } from "next/font/google";
import "./globals.css";

const fuente = Barlow({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--fuente" });

export const metadata: Metadata = {
  title: { default: "MiPase", template: "%s · MiPase" },
  description: "Cuotas y clases de tu gimnasio.",
  robots: { index: false, follow: false },
  formatDetection: { telephone: false },
};
export const viewport: Viewport = { themeColor: "#2f3fc4", width: "device-width", initialScale: 1 };

export default function Raiz({ children }: { children: React.ReactNode }) {
  return <html lang="es-AR" className={fuente.variable}><body>{children}</body></html>;
}
