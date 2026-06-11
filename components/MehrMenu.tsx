"use client";

import Link from "next/link";
import { useI18n } from "@/lib/i18n";

export function MehrMenu({ isAdmin }: { isAdmin: boolean }) {
  const { t } = useI18n();
  const items = [
    { href: "/mehr/profil", label: t("more.profile"), icon: "👤" },
    { href: "/mehr/regeln", label: t("more.rules"), icon: "📖" },
    ...(isAdmin ? [{ href: "/admin", label: t("more.admin"), icon: "🛠️" }] : []),
  ];
  return (
    <div className="px-3 py-4">
      <h1 className="text-xl font-extrabold mb-3 px-1">{t("more.title")}</h1>
      <div className="space-y-2">
        {items.map((item) => (
          <Link key={item.href} href={item.href} className="card flex items-center gap-3 p-4 font-semibold min-h-[56px]">
            <span className="text-2xl">{item.icon}</span> {item.label}
            <span className="ml-auto text-gray-300">›</span>
          </Link>
        ))}
      </div>
      <p className="text-xs text-gray-400 mt-6 px-1 leading-relaxed">{t("footer.privacy")}</p>
    </div>
  );
}
