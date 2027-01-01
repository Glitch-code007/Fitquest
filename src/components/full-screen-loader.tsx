import { BrandMark } from "@/components/brand";
import { Skeleton } from "@/components/ui/skeleton";

export function FullScreenLoader({ label = "Loading your quest…" }: { label?: string }) {
  return (
    <div className="grid min-h-screen place-items-center bg-background">
      <div className="flex flex-col items-center gap-4">
        <div className="animate-pulse-soft">
          <BrandMark className="h-12 w-12" />
        </div>
        <p className="label-caps">{label}</p>
      </div>
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-8 w-64" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-28 w-full" />
        ))}
      </div>
      <Skeleton className="h-72 w-full" />
    </div>
  );
}
