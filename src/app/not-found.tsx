import Link from "next/link";
import { Button } from "@/components/ui/button";
import { BrandMark } from "@/components/brand";

export default function NotFound() {
  return (
    <div className="grid min-h-screen place-items-center px-6 text-center">
      <div className="flex flex-col items-center gap-5">
        <BrandMark className="h-12 w-12" />
        <p className="font-display text-6xl font-extrabold tracking-tight">404</p>
        <p className="max-w-md text-muted-foreground">
          This area of the map is uncharted. The page you are looking for does not exist.
        </p>
        <Button asChild>
          <Link href="/dashboard">Return to Dashboard</Link>
        </Button>
      </div>
    </div>
  );
}
