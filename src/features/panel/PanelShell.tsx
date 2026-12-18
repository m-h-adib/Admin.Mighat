import { type ReactNode } from "react";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations } from "next-intl/server";
import { ArrowLeft, Plus } from "lucide-react";
import { cn } from "@/lib/cn";
import { getDirection } from "@/i18n/config";
import { getPageLocale } from "@/i18n/locale";
import { Link } from "@/i18n/navigation";
import { siteHref } from "@/lib/env";
import { fullName } from "@/lib/admin/format";
import { type Participant } from "@/lib/admin/types";
import { buttonVariants } from "@/components/ui/button-variants";
import { Wordmark } from "@/components/ornaments/Wordmark";
import { LocaleSwitcher } from "@/components/layout/LocaleSwitcher";
import { PanelBottomNav, PanelTopNav, PanelUserMenu } from "@/features/panel/PanelNav";
import { PanelProviders } from "@/features/panel/PanelProviders";

export async function PanelShell({
  participant,
  children,
}: {
  participant: Participant;
  children: ReactNode;
}) {
  const [locale, t, tCommon, messages] = await Promise.all([
    getPageLocale(),
    getTranslations("Panel"),
    getTranslations("Common"),
    getMessages(),
  ]);

  return (
    <NextIntlClientProvider messages={{ Panel: messages.Panel }}>
      <PanelProviders
        dir={getDirection(locale)}
        toast={{ label: t("toast.label"), close: t("toast.close") }}
      >
        <div className="flex min-h-dvh flex-col bg-canvas">
          <header className="sticky top-0 z-30 border-b border-gold/30 bg-green-900 pt-[env(safe-area-inset-top)] shadow-[0_10px_30px_-20px_rgb(0_0_0/0.6)]">
            <div className="mx-auto flex h-16 w-full max-w-content items-center gap-3 px-4 sm:px-6">
              <Link href="/" className="flex shrink-0 items-center gap-3 rounded-md">
                <Wordmark
                  label={tCommon("wordmark")}
                  variant="compact"
                  id="mq-wordmark-panel"
                  className="h-7 w-auto"
                />
                <span aria-hidden className="h-6 w-px bg-gold/40" />
                <span className="text-caption font-medium text-mist">{t("name")}</span>
              </Link>
              <div className="ms-6 hidden lg:block">
                <PanelTopNav />
              </div>
              <div className="ms-auto flex items-center gap-1.5">
                <a
                  href={siteHref("/", locale)}
                  className="hidden min-h-11 items-center gap-2 rounded-btn-sm px-3 text-caption text-mist transition-colors duration-200 hover:bg-white/5 hover:text-gold-light xl:inline-flex"
                >
                  <ArrowLeft className="size-4 rtl:-scale-x-100" aria-hidden />
                  {t("backToSite")}
                </a>
                <Link
                  href="/submit"
                  className={cn(
                    buttonVariants({ variant: "gold", size: "sm" }),
                    "me-1.5 hidden min-h-10 lg:inline-flex",
                  )}
                >
                  <Plus className="size-4.5" aria-hidden />
                  {t("nav.submit")}
                </Link>
                <LocaleSwitcher label={tCommon("language")} compact />
                <PanelUserMenu
                  name={fullName(participant)}
                  id={participant.id}
                  siteUrl={siteHref("/", locale)}
                  labels={{
                    profile: t("nav.profile"),
                    site: t("backToSite"),
                    logout: t("logout"),
                  }}
                />
              </div>
            </div>
          </header>
          <main
            id="main"
            tabIndex={-1}
            className="mx-auto w-full max-w-content flex-1 px-4 pt-5 pb-[calc(6.5rem+env(safe-area-inset-bottom))] outline-none sm:px-6 lg:pt-8 lg:pb-14"
          >
            {children}
          </main>
          <PanelBottomNav />
        </div>
      </PanelProviders>
    </NextIntlClientProvider>
  );
}
