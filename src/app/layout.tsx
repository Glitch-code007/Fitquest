import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "@/components/providers";

export const metadata: Metadata = {
  title: {
    default: "FITQUEST — Level Up Your Fitness",
    template: "%s | FITQUEST",
  },
  description:
    "FITQUEST is a gamified fitness tracker. Earn XP, level up, complete quests, unlock achievements and redeem rewards while you train.",
  applicationName: "FITQUEST",
  keywords: ["fitness", "workout tracker", "gym", "gamification", "XP", "streak", "training"],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body className="min-h-screen bg-background font-sans text-foreground antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
