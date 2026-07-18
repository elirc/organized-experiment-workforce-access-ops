import type { Metadata } from "next";

import "@/app/globals.css";
import { Providers } from "@/src/components/providers";

export const metadata: Metadata = {
  title: "Workforce Access Ops",
  description: "A learning-focused platform combining workforce operations with identity governance.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
