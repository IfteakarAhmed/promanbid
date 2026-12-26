import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Footer, Header } from "@/components/Chrome";

export const metadata: Metadata = {
  title: { default: "PromanBid: every answer traced to proof", template: "%s | PromanBid" },
  description: "Turn a long RFP into a compliance matrix, grounded drafts and a submission-ready proposal, with every sentence traced to a requirement and to proof.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#14532d" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col">
        <Header />
        <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
