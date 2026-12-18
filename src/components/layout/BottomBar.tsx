import { type ReactNode } from "react";
import { type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

export function BottomBar({ label, children }: { label: string; children: ReactNode }) {
  return (
    <nav
      aria-label={label}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line/70 bg-white/88 pb-[env(safe-area-inset-bottom)] shadow-[0_-10px_30px_-18px_rgb(0_36_26/0.3)] backdrop-blur-xl backdrop-saturate-150 lg:hidden"
    >
      <ul className="mx-auto flex h-16 max-w-lg items-stretch px-1.5">{children}</ul>
    </nav>
  );
}

export const bottomBarItem = (active: boolean) =>
  cn(
    "group flex h-full w-full flex-col items-center justify-center gap-0.5 text-[0.6875rem] leading-tight select-none",
    "transition-colors duration-200 ease-miqat active:opacity-80",
    active ? "font-bold text-green-900" : "font-medium text-sage hover:text-ink-muted",
  );

export function BottomBarIcon({
  icon: Icon,
  active,
  dot = false,
}: {
  icon: LucideIcon;
  active: boolean;
  dot?: boolean;
}) {
  return (
    <span className="relative flex h-8 w-15 items-center justify-center">
      <span
        aria-hidden
        className={cn(
          "absolute inset-0 rounded-full bg-firuze/14 transition-[opacity,scale] duration-300 ease-miqat",
          active ? "scale-100 opacity-100" : "scale-x-50 opacity-0",
        )}
      />
      <Icon
        aria-hidden
        strokeWidth={active ? 2.25 : 1.75}
        className={cn(
          "relative size-5.5 transition-transform duration-300 ease-miqat group-active:scale-90 motion-reduce:transition-none",
          active ? "text-teal" : "",
        )}
      />
      {dot && (
        <span
          aria-hidden
          className="absolute end-3 top-0.5 size-2 rounded-full bg-danger ring-2 ring-white"
        />
      )}
    </span>
  );
}
