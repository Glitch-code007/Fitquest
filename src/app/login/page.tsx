"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Loader2, LogIn } from "lucide-react";
import { useFitQuest } from "@/store/useFitQuest";
import { useHydrated } from "@/hooks/use-auth";
import { AuthLayout } from "@/components/auth-layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

const GOOGLE_ACCOUNTS = [
  { name: "Jordan Lee", email: "jordan.lee@gmail.com" },
  { name: "Alex Morgan", email: "alex.morgan@gmail.com" },
  { name: "Sam Rivera", email: "sam.rivera@gmail.com" },
];

function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.65l-3.57-2.77c-.99.66-2.26 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.11a6.6 6.6 0 0 1 0-4.22V7.05H2.18a11 11 0 0 0 0 9.9l3.66-2.84z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.05l3.66 2.84c.87-2.6 3.3-4.51 6.16-4.51z" />
    </svg>
  );
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const hydrated = useHydrated();
  const currentUserId = useFitQuest((s) => s.currentUserId);
  const login = useFitQuest((s) => s.login);
  const loginWithGoogle = useFitQuest((s) => s.loginWithGoogle);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(() => searchParams.get("error") ?? "");
  const [pending, setPending] = useState(false);
  const [googleOpen, setGoogleOpen] = useState(false);
  const [googleError, setGoogleError] = useState("");
  const [googleName, setGoogleName] = useState("Jordan Lee");
  const [googleEmail, setGoogleEmail] = useState("jordan.lee@gmail.com");
  const supabaseReady = isSupabaseConfigured();

  useEffect(() => {
    if (hydrated && currentUserId) router.replace("/dashboard");
  }, [hydrated, currentUserId, router]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setPending(true);
    const res = login(email, password);
    setPending(false);
    if (!res.ok) {
      setError(res.error ?? "Unable to sign in.");
      return;
    }
    toast.success("Welcome back, athlete!");
    router.replace("/dashboard");
  }

  async function google(name: string, accountEmail: string) {
    setGoogleError("");
    setError("");
    if (supabaseReady) {
      const supabase = createClient();
      if (!supabase) {
        setGoogleError("Supabase is not configured correctly.");
        return;
      }
      const origin = window.location.origin;
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${origin}/auth/callback?next=/dashboard`,
          queryParams: { prompt: "select_account" },
        },
      });
      if (error) {
        setGoogleError(error.message);
        return;
      }
      return;
    }

    const res = loginWithGoogle(name, accountEmail);
    if (!res.ok) {
      setGoogleError(res.error ?? "Unable to sign in with Google.");
      return;
    }
    setGoogleOpen(false);
    toast.success(`Signed in as ${name}`);
    router.replace("/dashboard");
  }

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to continue your quest."
      footer={
        <>
          New here?{" "}
          <Link href="/register" className="font-medium text-foreground underline-offset-4 hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <Input id="password" type="password" autoComplete="current-password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>
        {error ? <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p> : null}
        <Button type="submit" className="w-full" disabled={pending}>
          {pending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <LogIn className="mr-2 h-4 w-4" />}
          Sign in
        </Button>
      </form>

      <Button
        type="button"
        variant="outline"
        className="mt-4 w-full"
        onClick={() => {
          if (supabaseReady) { void google("", ""); } else { setGoogleOpen(true); }
        }}
      >
        <GoogleIcon className="mr-2 h-4 w-4" />
        Continue with Google
      </Button>
      {!supabaseReady ? (
        <p className="mt-2 text-center text-xs text-muted-foreground">
          Supabase not configured: using local demo Google sign-in.
        </p>
      ) : null}

      <Dialog open={googleOpen} onOpenChange={setGoogleOpen}>
        <DialogContent className="border-border bg-card sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Choose a Google account</DialogTitle>
            <DialogDescription>
              {supabaseReady ? "You'll be redirected to Google to sign in securely." : "Select an account to continue to FITQUEST (local mode)."}
            </DialogDescription>
          </DialogHeader>
          {!supabaseReady ? (
            <>
              <div className="space-y-2">
                {GOOGLE_ACCOUNTS.map((account) => (
                  <button key={account.email} type="button" onClick={() => void google(account.name, account.email)} className="edge-transition flex w-full items-center gap-3 rounded-lg border border-border bg-white/5 p-3 text-left hover:bg-white/10">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-foreground/10 text-xs font-semibold">{account.name.split(" ").map((part) => part[0]).join("").slice(0, 2)}</span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">{account.name}</span>
                      <span className="block truncate text-xs text-muted-foreground">{account.email}</span>
                    </span>
                  </button>
                ))}
              </div>
              <Separator />
              <div className="space-y-3">
                <p className="text-sm font-medium">Use another account</p>
                <div className="space-y-2"><Label htmlFor="g-name">Name</Label><Input id="g-name" value={googleName} onChange={(e) => setGoogleName(e.target.value)} /></div>
                <div className="space-y-2"><Label htmlFor="g-email">Email</Label><Input id="g-email" type="email" value={googleEmail} onChange={(e) => setGoogleEmail(e.target.value)} /></div>
                {googleError ? <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">{googleError}</p> : null}
                <Button type="button" className="w-full" onClick={() => void google(googleName, googleEmail)}>Continue</Button>
              </div>
            </>
          ) : (
            <div className="space-y-3">
              {googleError ? <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">{googleError}</p> : null}
              <Button type="button" className="w-full" onClick={() => void google("", "")}><GoogleIcon className="mr-2 h-4 w-4" /> Continue to Google</Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </AuthLayout>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="grid min-h-screen place-items-center text-sm text-muted-foreground">Loading...</div>}>
      <LoginForm />
    </Suspense>
  );
}
