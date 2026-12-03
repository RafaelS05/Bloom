import type { Metadata, Viewport } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import "./globals.css";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import { CartProvider } from "@/context/CartContext";

const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Bloom Perfumes",
  description:
    "Catálogo de perfumes Bloom — descubre tu fragancia y haz tu pedido por WhatsApp.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover", // usa toda la pantalla en iPhone con notch (con safe-area en CSS)
  themeColor: "#1f5f3f",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      className={`${playfair.variable} ${inter.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <CartProvider>
          <Navbar />
          <main className="flex-1">{children}</main>
          <footer
            className="flex flex-col items-center gap-1 border-t border-bloom-border px-4 pt-6 text-center text-sm text-bloom-muted sm:flex-row sm:justify-center sm:gap-2"
            style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 1.5rem)" }}
          >
            <span>🌸 Bloom Perfumes — pedidos por WhatsApp</span>
            <span className="hidden sm:inline">·</span>
            <Link href="/creditos" className="hover:text-bloom-text hover:underline">
              Créditos de imágenes
            </Link>
            <span className="hidden sm:inline">·</span>
            {/* Discreto a propósito: los clientes no necesitan cuenta para pedir. */}
            <Link
              href="/gestion-bloom"
              className="mt-2 rounded-full border border-bloom-border px-3 py-1 text-xs hover:border-bloom-primary hover:text-bloom-text sm:mt-0"
            >
              🔐 Acceso del equipo
            </Link>
          </footer>
        </CartProvider>
      </body>
    </html>
  );
}
