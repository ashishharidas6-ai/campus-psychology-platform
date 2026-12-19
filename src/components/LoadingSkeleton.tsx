import { cn } from "@/lib/utils";

interface LoadingSkeletonProps {
  variant?: "text" | "circle" | "rect" | "card";
  className?: string;
}

export function LoadingSkeleton({
  variant = "text",
  className,
}: LoadingSkeletonProps) {
  const baseStyles =
    "animate-pulse rounded-md bg-slate-200 dark:bg-slate-700";

  const variants: Record<string, string> = {
    text: "h-4 w-32",
    circle: "h-10 w-10 rounded-full",
    rect: "h-8 w-48",
    card: "h-48 w-full",
  };

  return (
    <div
      className={cn(baseStyles, variants[variant], className)}
    />
  );
}