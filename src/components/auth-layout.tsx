"use client";

import Link from "next/link";
import { Zap, Trophy, Target, Flame } from "lucide-react";
import { Brand } from "@/components/brand";

const HIGHLIGHTS = [
  { icon: Zap, title: "Earn XP & level up", text: "Every set, rep and workout feeds your progress." },
  { icon: Trophy, title: "Unlock achievements", text: "Fourteen badges to hunt across every discipline." },
  { icon: Target, title: "Set real goals", text: "Track weight, strength, cardio and consistency." },
  { icon: Flame, title: "Build streaks", text: "Show up daily and watch the flame grow." },
];

export function AuthLayout({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer: React.ReactNode;
}) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Brand / marketing panel */}
      <div className="relative hidden flex-col justify-between overflow-hidden border-r border-border bg-card/40 p-10 lg:flex">
        <div className="grid-bg absolute inset-0 opacity-60" aria-hidden />
        <div className="relative">
          <Brand />
        </div>
        <div className="relative space-y-8">
          <div className="space-y-3">
            <h1 className="font-display text-4xl font-extrabold leading-tight tracking-tight">
              Turn your training
              <br />
              into a{" "}
              <span className="text-outline">campaign.</span>
            </h1>
            <p className="max-w-md text-muted-foreground">
              FITQUEST is a gamified fitness tracker. Plan workouts, bank XP, climb levels and
              redeem real rewards for the work you put in.
            </p>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2">
            {HIGHLIGHTS.map((h) => (
              <li key={h.title} className="panel p-4">
                <h.icon className="h-5 w-5" />
                <p className="mt-3 font-display text-sm font-semibold">{h.title}</p>
                <p className="mt-1 text-xs text-muted-foreground">{h.text}</p>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-muted-foreground">
          All data is stored locally in your browser. No account required to explore.
        </p>
      </div>

      {/* Form panel */}
      <div className="flex flex-col items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <Brand />
          </div>
          <div className="mb-6 space-y-1.5">
            <h2 className="font-display text-2xl font-bold tracking-tight">{title}</h2>
            <p className="text-sm text-muted-foreground">{subtitle}</p>
          </div>
          {children}
          <div className="mt-6 text-center text-sm text-muted-foreground">{footer}</div>
        </div>
        <p className="mt-10 text-center text-xs text-muted-foreground">
          By continuing you agree to train hard and stay consistent.{" "}
          <Link href="/dashboard" className="underline-offset-4 hover:underline">
            Explore
          </Link>
        </p>
      </div>
    </div>
  );
}
