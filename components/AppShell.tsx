"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useI18n, type Lang } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/client";
import type { Announcement, Profile } from "@/lib/types";

export function AppShell({
  profile,
  announcement,
  children,
}: {
  profile: Profile;
  announcement: Announcement | null;
  children: React.ReactNode;
}) {
  const { lang, setLang, t } = useI18n();
  const pathname = usePathname();

  async function switchLang(l: Lang) {
    if (l === lang) return;
    setLang(l);
    await createClient().from("profiles").update({ language: l }).eq("id", profile.id);
  }

  const tabs = [
    { href: "/", label: t("nav.tippen"), icon: "⚽" },
    { href: "/tabelle", label: t("nav.tabelle"), icon: "🏆" },
    { href: "/mehr", label: t("nav.mehr"), icon: "☰" },
  ];

  return (
    <div className="min-h-dvh flex flex-col max-w-lg mx-auto bg-gray-50">
      <header className="sticky top-0 z-30 bg-krm-700 text-white shadow">
        <div className="flex items-center justify-between px-4 h-14">
          <Link href="/" className="font-extrabold text-lg tracking-tight">
            ⚽ KRM Tipp-Arena <span className="text-krm-200">26</span>
          </Link>
          <div className="flex rounded-lg overflow-hidden border border-krm-400 text-sm font-semibold">
            <button
              onClick={() => switchLang("de")}
              className={`px-2.5 py-1.5 min-h-[36px] ${lang === "de" ? "bg-white text-krm-800" : "bg-krm-600"}`}
              aria-pressed={lang === "de"}
            >
              🇦🇹 DE
            </button>
            <button
              onClick={() => switchLang("hr")}
              className={`px-2.5 py-1.5 min-h-[36px] ${lang === "hr" ? "bg-white text-krm-800" : "bg-krm-600"}`}
              aria-pressed={lang === "hr"}
            >
              🇭🇷 HR
            </button>
          </div>
        </div>
        {announcement && (
          <div className="bg-amber-300 text-amber-950 text-sm px-4 py-2 font-medium">
            {lang === "hr" ? announcement.text_hr : announcement.text_de}
          </div>
        )}
      </header>

      <main className="flex-1 pb-24">{children}</main>

      <nav className="fixed bottom-0 inset-x-0 z-30 bg-white border-t border-gray-200 max-w-lg mx-auto">
        <div className="grid grid-cols-3">
          {tabs.map((tab) => {
            const active = tab.href === "/" ? pathname === "/" : pathname.startsWith(tab.href);
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={`flex flex-col items-center justify-center py-2 min-h-[56px] text-xs font-semibold ${
                  active ? "text-krm-700" : "text-gray-400"
                }`}
              >
                <span className="text-xl leading-none mb-0.5">{tab.icon}</span>
                {tab.label}
              </Link>
            );
          })}
        </div>
        <div className="h-[env(safe-area-inset-bottom)]" />
      </nav>
    </div>
  );
}
