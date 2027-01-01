import {
  LayoutDashboard,
  CalendarRange,
  Dumbbell,
  Target,
  TrendingUp,
  Swords,
  Gift,
  Settings,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  description: string;
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, description: "Your daily overview" },
  { href: "/plan", label: "Workout Plan", icon: CalendarRange, description: "Plan and schedule training" },
  { href: "/library", label: "Exercise Library", icon: Dumbbell, description: "Browse every exercise" },
  { href: "/goals", label: "Goals", icon: Target, description: "Set and track your targets" },
  { href: "/progress", label: "Progress", icon: TrendingUp, description: "Charts and statistics" },
  { href: "/challenges", label: "Challenges", icon: Swords, description: "Daily quests and missions" },
  { href: "/rewards", label: "Rewards Shop", icon: Gift, description: "Redeem your points" },
  { href: "/settings", label: "Settings", icon: Settings, description: "Profile and preferences" },
];

export function getNavItem(pathname: string): NavItem | undefined {
  return NAV_ITEMS.find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`));
}
