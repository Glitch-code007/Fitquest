import Link from "next/link";
import { cn } from "@/lib/utils";

export function BrandMark({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "relative grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-white/20 bg-white/5 text-white",
        className
      )}
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none">
        <path
          d="M13.5 2 4 13.2h6.2L9.8 22 20 10.4h-6.4L13.5 2Z"
          fill="currentColor"
          stroke="currentColor"
          strokeWidth="1"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

export function Brand({
  className,
  compact = false,
  href,
  onClick,
  title,
  "aria-label": ariaLabel,
}: {
  className?: string;
  compact?: boolean;
  href?: string;
  onClick?: () => void;
  title?: string;
  "aria-label"?: string;
}) {
  const content = (
    <>
      <BrandMark />
      {!compact ? (
        <div className="leading-none">
          <span className="font-display text-lg font-extrabold tracking-[0.2em]">FITQUEST</span>
        </div>
      ) : null}
    </>
  );

  if (href) {
    return (
      <Link
        href={href}
        title={title}
        aria-label={ariaLabel}
        className={cn(
          "edge-transition flex items-center gap-2.5 rounded-lg outline-none ring-ring focus-visible:ring-2",
          className
        )}
      >
        {content}
      </Link>
    );
  }

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        title={title}
        aria-label={ariaLabel}
        className={cn(
          "edge-transition flex items-center gap-2.5 rounded-lg outline-none ring-ring focus-visible:ring-2",
          className
        )}
      >
        {content}
      </button>
    );
  }

  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      {content}
    </div>
  );
}
