"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Menu, Flame, Coins, LogOut, Settings as SettingsIcon, Sparkles, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { NAV_ITEMS, getNavItem } from "@/lib/nav";
import { useFitQuest, useCurrentWorkspace } from "@/store/useFitQuest";
import { computeStats } from "@/lib/gamification";
import { Brand } from "@/components/brand";
import { FullScreenLoader } from "@/components/full-screen-loader";
import { useRequireAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Chip } from "@/components/common";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

const SIDEBAR_STORAGE_KEY = "fitquest:sidebar-collapsed";
const sidebarListeners = new Set<() => void>();

function getSidebarSnapshot() {
  return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === "true";
}

function subscribeToSidebar(callback: () => void) {
  sidebarListeners.add(callback);
  return () => {
    sidebarListeners.delete(callback);
  };
}

function setSidebarCollapsed(next: boolean) {
  window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
  sidebarListeners.forEach((listener) => listener());
}

function NavLinks({
  onNavigate,
  collapsed = false,
}: {
  onNavigate?: () => void;
  collapsed?: boolean;
}) {
  const pathname = usePathname();
  return (
    <nav className="flex flex-col gap-1">
      {NAV_ITEMS.filter((item) => item.href !== "/dashboard").map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-label={item.label}
            title={collapsed ? item.label : undefined}
            className={cn(
              "edge-transition group relative flex items-center rounded-lg py-2.5 text-sm font-medium transition-all duration-200",
              collapsed ? "justify-center px-2" : "gap-3 px-3",
              active
                ? "bg-white/10 text-foreground"
                : "text-muted-foreground hover:bg-white/5 hover:text-foreground"
            )}
          >
            <span
              className={cn(
                "absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-full bg-white transition-opacity",
                active ? "opacity-100" : "opacity-0"
              )}
            />
            <Icon
              className={cn(
                active ? "text-foreground" : "text-muted-foreground",
                collapsed ? "h-5 w-5" : "h-4 w-4"
              )}
            />
            {collapsed ? null : item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function TopBar() {
  const router = useRouter();
  const pathname = usePathname();
  const ws = useCurrentWorkspace();
  const logout = useFitQuest((s) => s.logout);
  const nav = getNavItem(pathname);
  const stats = ws ? computeStats(ws) : null;

  async function handleLogout() {
    if (isSupabaseConfigured()) {
      const supabase = createClient();
      if (supabase) await supabase.auth.signOut();
    }
    logout();
    router.replace("/login");
  }

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 w-full max-w-[1600px] items-center gap-3 px-4 sm:px-6">
        {/* Mobile nav */}
        <Sheet>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open navigation">
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-72 border-border bg-card p-0">
            <SheetTitle className="sr-only">Navigation</SheetTitle>
            <div className="flex h-full flex-col p-4">
              <Brand href="/dashboard" aria-label="Go to dashboard" className="px-2 py-2" />
              <div className="mt-4 flex-1 overflow-y-auto scrollbar-thin">
                <NavLinks />
              </div>
            </div>
          </SheetContent>
        </Sheet>

        <div className="lg:hidden">
          <Brand href="/dashboard" aria-label="Go to dashboard" />
        </div>

        <div className="hidden min-w-0 flex-col lg:flex">
          <p className="label-caps">{nav?.description ?? "FITQUEST"}</p>
          <h2 className="truncate font-display text-lg font-bold leading-tight">
            {nav?.label ?? "Dashboard"}
          </h2>
        </div>

        <div className="ml-auto flex items-center gap-2">
          <Link
            href="/rewards"
            title="Open reward shop"
            aria-label="Open reward shop"
            className="edge-transition hidden rounded-lg sm:inline-flex"
          >
            <Chip className="transition-colors hover:bg-white/10">
              <Coins className="h-3.5 w-3.5" />
              <span className="tabular-nums">{stats?.pointsBalance.toLocaleString() ?? 0}</span>
            </Chip>
          </Link>
          <Chip className="hidden sm:inline-flex">
            <Flame className="h-3.5 w-3.5" />
            <span className="tabular-nums">{stats?.currentStreak ?? 0}</span>
          </Chip>
          <Chip className="hidden md:inline-flex">
            <Sparkles className="h-3.5 w-3.5" />
            <span className="tabular-nums">Lvl {stats?.level ?? 1}</span>
          </Chip>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="edge-transition grid h-9 w-9 place-items-center overflow-hidden rounded-full border border-border bg-white/5 font-display text-xs font-bold outline-none ring-ring transition-all duration-200 hover:border-white/30 focus-visible:ring-2">
                {ws?.profile.avatar && ws.profile.avatar.startsWith("http") ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={ws.profile.avatar} alt={ws.profile.name} className="h-full w-full object-cover" />
                ) : (
                  ws?.profile.avatar || "A"
                )}
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56 border-border bg-popover">
              <DropdownMenuLabel className="flex flex-col gap-0.5">
                <span className="truncate font-semibold">{ws?.profile.name}</span>
                <span className="truncate text-xs font-normal text-muted-foreground">
                  {ws?.profile.email || "local account"}
                </span>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => router.push("/settings")}>
                <SettingsIcon className="mr-2 h-4 w-4" /> Settings
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => router.push("/challenges")}>
                <Sparkles className="mr-2 h-4 w-4" /> Quests
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="text-destructive focus:text-destructive"
                onSelect={() => {
                  void handleLogout();
                }}
              >
                <LogOut className="mr-2 h-4 w-4" /> Log out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}

function QuickAddButton() {
  const router = useRouter();
  return (
    <Button
      onClick={() => router.push("/plan")}
      className="fixed bottom-5 right-5 z-30 h-12 gap-2 rounded-full px-5 lg:hidden"
    >
      <Plus className="h-5 w-5" /> Plan
    </Button>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { ready } = useRequireAuth();
  const sidebarCollapsed = React.useSyncExternalStore(
    subscribeToSidebar,
    getSidebarSnapshot,
    () => false
  );

  const toggleSidebar = () => setSidebarCollapsed(!sidebarCollapsed);

  if (!ready) return <FullScreenLoader />;

  return (
    <div className="flex min-h-screen">
      <aside
        className={cn(
          "sticky top-0 hidden h-screen shrink-0 flex-col border-r border-border bg-card/40 py-4 transition-[width] duration-200 lg:flex",
          sidebarCollapsed ? "w-20 px-3" : "w-72 px-4"
        )}
      >
        <Brand
          compact={sidebarCollapsed}
          href="/dashboard"
          aria-label="Go to dashboard"
          title="Dashboard"
          className={cn("py-2", sidebarCollapsed ? "justify-center" : "px-2")}
        />
        <button
          type="button"
          onClick={toggleSidebar}
          aria-label={sidebarCollapsed ? "Expand sidebar" : "Minimize sidebar"}
          title={sidebarCollapsed ? "Expand sidebar" : "Minimize sidebar"}
          className={cn(
            "edge-transition mt-5 flex w-full items-center rounded-lg py-2.5 text-muted-foreground transition-colors hover:bg-white/5 hover:text-foreground",
            sidebarCollapsed ? "justify-center px-2" : "px-3"
          )}
        >
          <Menu className={cn("shrink-0", sidebarCollapsed ? "h-5 w-5" : "h-4 w-4")} />
        </button>
        <div className="mt-1 flex-1 overflow-y-auto scrollbar-thin">
          <NavLinks collapsed={sidebarCollapsed} />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar />
        <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-6 sm:px-6 sm:py-8">
          {children}
        </main>
        <footer className="border-t border-border px-4 py-4 text-center text-xs text-muted-foreground sm:px-6">
          FITQUEST — Train hard. Level up. Stay consistent.
        </footer>
      </div>
      <QuickAddButton />
    </div>
  );
}
