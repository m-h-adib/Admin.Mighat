"use client";

import { useTranslations } from "next-intl";
import {
  ExternalLink,
  House,
  Layers,
  LogOut,
  type LucideIcon,
  Plus,
  Trophy,
  UserRound,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { type Pathname } from "@/i18n/href";
import { Link, useCurrentLocale, usePathname } from "@/i18n/navigation";
import { signOut } from "@/lib/auth/actions";
import { Avatar } from "@/components/admin/primitives";
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuLabel,
  MenuSeparator,
  MenuTrigger,
} from "@/components/admin/overlay";
import { BottomBar, BottomBarIcon, bottomBarItem } from "@/components/layout/BottomBar";

const items = [
  { href: "/", key: "home", icon: House },
  { href: "/works", key: "works", icon: Layers },
  { href: "/submit", key: "submit", icon: Plus },
  { href: "/results", key: "results", icon: Trophy },
  { href: "/profile", key: "profile", icon: UserRound },
] as const satisfies readonly { href: Pathname; key: string; icon: LucideIcon }[];

function isActive(pathname: string, href: Pathname) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

export function PanelTopNav() {
  const t = useTranslations("Panel.nav");
  const pathname = usePathname();
  return (
    <nav aria-label={t("label")} className="hidden lg:block">
      <ul className="flex items-center gap-1">
        {items
          .filter((item) => item.key !== "submit" && item.key !== "profile")
          .map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <li key={item.key}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative flex h-10 items-center gap-2 rounded-btn-sm px-3.5 text-sm transition-colors duration-200 ease-miqat",
                    active
                      ? "bg-white/9 font-medium text-parchment"
                      : "text-mist-light hover:bg-white/5 hover:text-white",
                  )}
                >
                  <item.icon
                    className={cn("size-4.5", active ? "text-gold-light" : "text-sage")}
                    aria-hidden
                  />
                  {t(item.key)}
                  <span
                    aria-hidden
                    className={cn(
                      "absolute inset-x-3.5 -bottom-3 h-0.75 rounded-full bg-gold transition-[opacity,scale] duration-300 ease-miqat",
                      active ? "opacity-100" : "scale-x-0 opacity-0",
                    )}
                  />
                </Link>
              </li>
            );
          })}
      </ul>
    </nav>
  );
}

export function PanelBottomNav() {
  const t = useTranslations("Panel.nav");
  const pathname = usePathname();
  if (pathname === "/submit") return null;
  return (
    <BottomBar label={t("label")}>
      {items.map((item) => {
        const active = isActive(pathname, item.href);
        if (item.key === "submit")
          return (
            <li key={item.key} className="flex flex-1 justify-center">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group flex h-full flex-col items-center justify-end gap-0.5 pb-1.75 text-[0.6875rem] leading-tight select-none",
                  active ? "font-bold text-green-900" : "font-medium text-ink-muted",
                )}
              >
                <span
                  className={cn(
                    "-mt-7 mb-0.5 flex size-13 items-center justify-center rounded-full text-green-950 shadow-lift ring-4 ring-canvas",
                    "transition-[background-color,scale] duration-300 ease-miqat group-hover:bg-gold-light group-active:scale-90",
                    active ? "bg-gold-light" : "bg-gold",
                  )}
                >
                  <Plus className="size-6" strokeWidth={2.5} aria-hidden />
                </span>
                {t(item.key)}
              </Link>
            </li>
          );
        return (
          <li key={item.key} className="flex-1">
            <Link
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={bottomBarItem(active)}
            >
              <BottomBarIcon icon={item.icon} active={active} />
              {t(item.key)}
            </Link>
          </li>
        );
      })}
    </BottomBar>
  );
}

export function PanelUserMenu({
  name,
  id,
  siteUrl,
  labels,
}: {
  name: string;
  id: string;
  siteUrl: string;
  labels: { profile: string; site: string; logout: string };
}) {
  const locale = useCurrentLocale();
  function leave() {
    const data = new FormData();
    data.set("locale", locale);
    void signOut(data);
  }
  return (
    <Menu>
      <MenuTrigger
        aria-label={name}
        className="hidden rounded-full p-0.5 ring-2 ring-gold/40 transition-[box-shadow] duration-200 hover:ring-gold-light lg:block"
      >
        <Avatar name={name} id={id} />
      </MenuTrigger>
      <MenuContent className="w-60">
        <MenuLabel>{name}</MenuLabel>
        <MenuItem asChild>
          <Link href="/profile">
            <UserRound aria-hidden />
            {labels.profile}
          </Link>
        </MenuItem>
        <MenuItem asChild>
          <a href={siteUrl}>
            <ExternalLink aria-hidden />
            {labels.site}
          </a>
        </MenuItem>
        <MenuSeparator />
        <MenuItem tone="danger" onSelect={leave}>
          <LogOut className="rtl:-scale-x-100" aria-hidden />
          {labels.logout}
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}
