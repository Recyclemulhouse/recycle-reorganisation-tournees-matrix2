import type { Metadata } from "next";
import montserrat from '@/app/ui/fonts';
import "./globals.css";
import { WidthScreenProvider } from "./contexte/widthScreenContexte";
import SessionProvider from "./providers/SessionProvider";
import { AppToaster } from "./ui/components/reusable";

export const metadata: Metadata = {
  title: "Recycle Dashboard",
  description: "Outil de gestion de tournées",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="manifest" href="/manifest.json" />
      </head>
      <WidthScreenProvider>
        <body className={montserrat.className}>
          <SessionProvider>
            {children}
          </SessionProvider>
          <AppToaster />
        </body>
      </WidthScreenProvider>
    </html>
  );
}
