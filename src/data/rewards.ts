import type { Reward } from "@/types";

/** Default reward shop catalogue. Users can also create custom rewards. */
export const REWARD_SHOP: Reward[] = [
  {
    id: "rw-cheat-meal",
    name: "Cheat Meal",
    description: "One guilt-free favourite meal of your choice.",
    cost: 150,
    category: "food",
    icon: "Pizza",
  },
  {
    id: "rw-rest-day",
    name: "Guilt-Free Rest Day",
    description: "An extra rest day that doesn't break your streak.",
    cost: 200,
    category: "rest",
    icon: "Moon",
  },
  {
    id: "rw-protein-scoop",
    name: "New Protein Flavour",
    description: "Treat yourself to a new protein or supplement.",
    cost: 350,
    category: "food",
    icon: "CupSoda",
  },
  {
    id: "rw-new-gear",
    name: "Training Gear Upgrade",
    description: "A new pair of lifting gloves, wraps or a lifting belt.",
    cost: 600,
    category: "gear",
    icon: "Dumbbell",
  },
  {
    id: "rw-sneakers",
    name: "New Training Shoes",
    description: "Reward your hard work with fresh footwear.",
    cost: 1200,
    category: "gear",
    icon: "Footprints",
  },
  {
    id: "rw-spa",
    name: "Recovery Massage",
    description: "Book a sports massage or spa session.",
    cost: 500,
    category: "experience",
    icon: "Sparkles",
  },
  {
    id: "rw-movie",
    name: "Movie Night",
    description: "A night off with your favourite film and snacks.",
    cost: 100,
    category: "experience",
    icon: "Clapperboard",
  },
  {
    id: "rw-sleep-in",
    name: "Sleep-In Pass",
    description: "One lazy morning without an alarm.",
    cost: 120,
    category: "rest",
    icon: "BedDouble",
  },
  {
    id: "rw-tracker",
    name: "Fitness Tracker",
    description: "A wearable or heart-rate monitor upgrade.",
    cost: 2500,
    category: "gear",
    icon: "Watch",
  },
  {
    id: "rw-vacation",
    name: "Weekend Getaway",
    description: "The ultimate reward — book a short trip.",
    cost: 5000,
    category: "experience",
    icon: "Plane",
  },
];

export function getRewardById(id: string): Reward | undefined {
  return REWARD_SHOP.find((r) => r.id === id);
}
