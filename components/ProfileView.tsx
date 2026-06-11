"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useI18n } from "@/lib/i18n";
import { BonusForm } from "@/components/BonusForm";
import type { BonusAnswer, BonusQuestion, Profile, Team } from "@/lib/types";

export function ProfileView({
  profile, stats, questions, answers, teams, jokerPhases,
}: {
  profile: Profile;
  stats: { rank: number; total_points: number; exact_count: number; tips_count: number } | null;
  questions: BonusQuestion[];
  answers: BonusAnswer[];
  teams: Team[];
  jokerPhases: number[];
}) {
  const { t } = useI18n();
  const router = useRouter();
  const supabase = createClient();
  const [reminders, setReminders] = useState(profile.email_reminders);

  async function toggleReminders() {
    const next = !reminders;
    setReminders(next);
    await supabase.from("profiles").update({ email_reminders: next }).eq("id", profile.id);
  }

  async function logout() {
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  const statCards = [
    { label: t("profile.rank"), value: stats?.rank ? `${stats.rank}.` : "—" },
    { label: t("profile.points"), value: stats?.total_points ?? 0 },
    { label: t("profile.exact"), value: stats?.exact_count ?? 0 },
    { label: t("profile.tipped"), value: stats?.tips_count ?? 0 },
  ];

  return (
    <div className="px-3 py-4 space-y-5">
      <div className="flex items-center gap-3 px-1">
        <div className="w-14 h-14 rounded-full bg-krm-600 text-white flex items-center justify-center text-2xl font-extrabold">
          {profile.alias?.[0]?.toUpperCase()}
        </div>
        <div>
          <h1 className="text-xl font-extrabold">{profile.alias}</h1>
          <p className="text-sm text-gray-500">{t(`onboarding.department.${profile.department ?? "sonstige"}`)}</p>
        </div>
      </div>

      <section className="card p-4">
        <h2 className="font-bold mb-3">{t("profile.stats")}</h2>
        <div className="grid grid-cols-4 gap-2 text-center">
          {statCards.map((s) => (
            <div key={s.label} className="rounded-xl bg-gray-50 py-3">
              <div className="text-xl font-extrabold text-krm-700">{s.value}</div>
              <div className="text-xxs text-gray-500 font-medium px-1">{s.label}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="card p-4">
        <h2 className="font-bold mb-2">🃏 {t("profile.joker.title")}</h2>
        <div className="space-y-1.5 text-sm">
          {[1, 2, 3].map((phase) => (
            <div key={phase} className="flex items-center justify-between">
              <span>{t(`profile.joker.phase${phase}`)}</span>
              <span className={jokerPhases.includes(phase) ? "font-bold text-purple-600" : "text-gray-400"}>
                {jokerPhases.includes(phase) ? "🃏 ✓" : t("profile.joker.unused")}
              </span>
            </div>
          ))}
        </div>
        <p className="text-xs text-gray-400 mt-2">{t("profile.joker.hint")}</p>
      </section>

      <section className="card p-4">
        <h2 className="font-bold mb-3">🎯 {t("profile.bonus.title")}</h2>
        <BonusForm userId={profile.id} questions={questions} teams={teams} initialAnswers={answers} />
      </section>

      <section className="card p-4 space-y-3">
        <h2 className="font-bold">💶 {t("profile.pot.title")}</h2>
        <p className="text-sm">
          {profile.pot_optin
            ? profile.pot_paid ? `✅ ${t("profile.pot.in_paid")}` : `⏳ ${t("profile.pot.in_unpaid")}`
            : t("profile.pot.out")}
        </p>
        <label className="flex items-center justify-between min-h-[44px] cursor-pointer">
          <span className="text-sm font-medium pr-3">📧 {t("profile.reminders")}</span>
          <button
            role="switch" aria-checked={reminders} onClick={toggleReminders}
            className={`w-12 h-7 rounded-full transition-colors flex-none ${reminders ? "bg-krm-500" : "bg-gray-300"}`}
          >
            <span className={`block w-5 h-5 bg-white rounded-full mt-1 transition-transform ${reminders ? "translate-x-6" : "translate-x-1"}`} />
          </button>
        </label>
      </section>

      <section className="card p-4">
        <h2 className="font-bold mb-1">🔒 {t("profile.privacy.title")}</h2>
        <p className="text-xs text-gray-500 leading-relaxed">{t("profile.privacy.body")}</p>
      </section>

      <button onClick={logout} className="btn-ghost w-full text-red-600">
        {t("profile.logout")}
      </button>
    </div>
  );
}
