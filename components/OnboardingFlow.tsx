"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { I18nProvider, useI18n, type Lang } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/client";
import { BonusForm } from "@/components/BonusForm";
import type { BonusAnswer, BonusQuestion, Team } from "@/lib/types";

interface Props {
  userId: string;
  email: string;
  teams: Team[];
  questions: BonusQuestion[];
  answers: BonusAnswer[];
}

export function OnboardingFlow(props: Props) {
  return (
    <I18nProvider initialLang="de">
      <Flow {...props} />
    </I18nProvider>
  );
}

function Flow({ userId, teams, questions, answers }: Props) {
  const { lang, setLang, t } = useI18n();
  const router = useRouter();
  const supabase = createClient();

  const [step, setStep] = useState(1);
  const [alias, setAlias] = useState("");
  const [department, setDepartment] = useState<"produktion" | "buero" | "sonstige">("produktion");
  const [potOptin, setPotOptin] = useState<boolean | null>(null);
  const [aliasError, setAliasError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const TOTAL = 4;

  async function submitAlias() {
    const trimmed = alias.trim();
    if (trimmed.length < 3 || trimmed.length > 20) {
      setAliasError(t("onboarding.alias.invalid"));
      return;
    }
    setBusy(true);
    const { data: taken } = await supabase.rpc("alias_taken", { p_alias: trimmed });
    if (taken) {
      setAliasError(t("onboarding.alias.taken"));
      setBusy(false);
      return;
    }
    setAliasError(null);
    setBusy(false);
    setStep(3);
  }

  async function finish() {
    setBusy(true);
    const { error } = await supabase
      .from("profiles")
      .update({
        alias: alias.trim(),
        language: lang,
        department,
        pot_optin: potOptin ?? false,
        onboarded_at: new Date().toISOString(),
      })
      .eq("id", userId);
    if (error) {
      setBusy(false);
      if (error.message.includes("alias")) { setStep(2); setAliasError(t("onboarding.alias.taken")); }
      return;
    }
    fetch("/api/welcome", { method: "POST" }).catch(() => {}); // Willkommensmail (best effort)
    router.push("/");
    router.refresh();
  }

  return (
    <main className="min-h-dvh max-w-lg mx-auto px-5 py-8 bg-gray-50">
      <div className="mb-6">
        <div className="text-sm text-gray-500 mb-1">{t("onboarding.step", { n: step, total: TOTAL })}</div>
        <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
          <div className="h-full bg-krm-500 transition-all" style={{ width: `${(step / TOTAL) * 100}%` }} />
        </div>
      </div>

      {step === 1 && (
        <section className="space-y-4">
          <h1 className="text-2xl font-extrabold">⚽ {t("onboarding.lang.title")}</h1>
          {(["de", "hr"] as Lang[]).map((l) => (
            <button
              key={l}
              onClick={() => { setLang(l); setStep(2); }}
              className={`w-full card p-5 text-left text-xl font-bold border-2 ${lang === l ? "border-krm-500" : "border-transparent"}`}
            >
              {t(`onboarding.lang.${l}`)}
            </button>
          ))}
        </section>
      )}

      {step === 2 && (
        <section className="space-y-5">
          <h1 className="text-2xl font-extrabold">{t("onboarding.alias.title")}</h1>
          <label className="block space-y-1">
            <span className="text-sm font-semibold">{t("onboarding.alias.label")}</span>
            <input
              className="input text-lg"
              value={alias}
              maxLength={20}
              autoFocus
              onChange={(e) => { setAlias(e.target.value); setAliasError(null); }}
              placeholder="z. B. Tormaschine9"
            />
            <span className="text-xs text-gray-500">{t("onboarding.alias.help")}</span>
          </label>
          {aliasError && <p className="text-sm font-medium text-red-600">{aliasError}</p>}

          <div className="space-y-1">
            <span className="text-sm font-semibold">{t("onboarding.department.label")}</span>
            <div className="grid grid-cols-3 gap-2">
              {(["produktion", "buero", "sonstige"] as const).map((d) => (
                <button
                  key={d}
                  onClick={() => setDepartment(d)}
                  className={`btn ${department === d ? "bg-krm-600 text-white" : "bg-white border-2 border-gray-200"}`}
                >
                  {t(`onboarding.department.${d}`)}
                </button>
              ))}
            </div>
          </div>

          <div className="flex gap-2 pt-2">
            <button className="btn-ghost flex-none" onClick={() => setStep(1)}>{t("onboarding.back")}</button>
            <button className="btn-primary flex-1" disabled={busy} onClick={submitAlias}>
              {busy ? t("onboarding.saving") : t("onboarding.next")}
            </button>
          </div>
        </section>
      )}

      {step === 3 && (
        <section className="space-y-5">
          <h1 className="text-2xl font-extrabold">💶 {t("onboarding.pot.title")}</h1>
          <p className="text-gray-700 leading-relaxed">{t("onboarding.pot.body")}</p>
          <button
            onClick={() => { setPotOptin(true); setStep(4); }}
            className={`w-full card p-5 text-left font-bold border-2 ${potOptin === true ? "border-krm-500" : "border-transparent"}`}
          >
            ✅ {t("onboarding.pot.yes")}
          </button>
          <button
            onClick={() => { setPotOptin(false); setStep(4); }}
            className={`w-full card p-5 text-left font-bold border-2 ${potOptin === false ? "border-krm-500" : "border-transparent"}`}
          >
            {t("onboarding.pot.no")}
          </button>
          <button className="btn-ghost" onClick={() => setStep(2)}>{t("onboarding.back")}</button>
        </section>
      )}

      {step === 4 && (
        <section className="space-y-5">
          <h1 className="text-2xl font-extrabold">🎯 {t("onboarding.bonus.title")}</h1>
          <p className="text-gray-700">{t("onboarding.bonus.body")}</p>
          <div className="card p-5">
            <BonusForm userId={userId} questions={questions} teams={teams} initialAnswers={answers} />
          </div>
          <div className="flex gap-2">
            <button className="btn-ghost flex-none" onClick={() => setStep(3)}>{t("onboarding.back")}</button>
            <button className="btn-primary flex-1 text-lg" disabled={busy} onClick={finish}>
              {busy ? t("onboarding.saving") : t("onboarding.done")}
            </button>
          </div>
          <p className="text-xs text-gray-400 text-center">{t("onboarding.bonus.later")}</p>
        </section>
      )}
    </main>
  );
}
