import type { Metadata } from "next";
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
          <footer className="border-t border-bloom-border py-6 text-center text-sm text-bloom-muted">
            🌸 Bloom Perfumes — pedidos por WhatsApp
            <span className="mx-2">·</span>
            <Link href="/creditos" className="hover:text-bloom-text hover:underline">
              Créditos de imágenes
            </Link>
          </footer>
        </CartProvider>
      </body>
    </html>
  );
}
