"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useI18n } from "@/lib/i18n";
import { teamName } from "@/lib/format";
import type { BonusAnswer, BonusQuestion, Team } from "@/lib/types";

const STAGES = ["group", "r32", "r16", "qf", "sf", "final", "champion"] as const;

// Bekannte WM-Stürmer für Autocomplete (frei erweiterbar — Freitext bleibt erlaubt)
const TOPSCORER_SUGGESTIONS = [
  "Harry Kane", "Kylian Mbappé", "Erling Haaland", "Lionel Messi", "Cristiano Ronaldo",
  "Vinícius Júnior", "Lautaro Martínez", "Julián Álvarez", "Jamal Musiala", "Florian Wirtz",
  "Lamine Yamal", "Andrej Kramarić", "Edin Džeko", "Marko Arnautović", "Christoph Baumgartner",
  "Memphis Depay", "Cody Gakpo", "Romelu Lukaku", "Victor Osimhen", "Mohamed Salah",
  "Serhou Guirassy", "Bukayo Saka", "Jude Bellingham", "Phil Foden", "Antoine Griezmann",
  "Ousmane Dembélé", "Álvaro Morata", "Darwin Núñez", "Federico Valverde", "Christian Pulisic",
];

export function BonusForm({
  userId,
  questions,
  teams,
  initialAnswers,
  onAllSaved,
}: {
  userId: string;
  questions: BonusQuestion[];
  teams: Team[];
  initialAnswers: BonusAnswer[];
  onAllSaved?: () => void;
}) {
  const { lang, t } = useI18n();
  const supabase = useMemo(() => createClient(), []);
  const [answers, setAnswers] = useState<Record<string, Partial<BonusAnswer>>>(() => {
    const map: Record<string, Partial<BonusAnswer>> = {};
    for (const a of initialAnswers) map[a.question_id] = a;
    return map;
  });
  const [savedFlash, setSavedFlash] = useState<Record<string, boolean>>({});
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const deadline = questions[0] ? new Date(questions[0].deadline) : null;
  const [closed, setClosed] = useState(deadline ? Date.now() >= deadline.getTime() : false);
  useEffect(() => {
    if (!deadline || closed) return;
    const id = setInterval(() => Date.now() >= deadline.getTime() && setClosed(true), 30000);
    return () => clearInterval(id);
  }, [deadline, closed]);

  async function save(qid: string, patch: Partial<BonusAnswer>) {
    const next = { ...answers[qid], ...patch };
    setAnswers((s) => ({ ...s, [qid]: next }));
    clearTimeout(timers.current[qid]);
    timers.current[qid] = setTimeout(async () => {
      const { error } = await supabase.from("bonus_answers").upsert({
        user_id: userId,
        question_id: qid,
        team_id: next.team_id ?? null,
        text_value: next.text_value ?? null,
        stage_value: next.stage_value ?? null,
        number_value: next.number_value ?? null,
      });
      if (!error) {
        setSavedFlash((s) => ({ ...s, [qid]: true }));
        setTimeout(() => setSavedFlash((s) => ({ ...s, [qid]: false })), 1500);
        onAllSaved?.();
      }
    }, 400);
  }

  const sortedTeams = [...teams].sort((a, b) => teamName(a, lang).localeCompare(teamName(b, lang)));

  const label = (q: BonusQuestion) =>
    q.id === "champion" ? `${t("bonus.champion")} (${t("bonus.champion.points")})`
    : q.id === "topscorer" ? `${t("bonus.topscorer")} (${t("bonus.topscorer.points")})`
    : q.id === "total_goals" ? t("bonus.total_goals")
    : `${t(`bonus.${q.id}`)} (${t("bonus.run.points")})`;

  return (
    <div className="space-y-5">
      {closed && <p className="text-sm font-medium text-amber-700 bg-amber-50 rounded-lg p-3">{t("bonus.closed")}</p>}
      {!closed && <p className="text-xs text-gray-500">{t("bonus.deadline")}</p>}

      {questions.map((q) => {
        const a = answers[q.id] ?? {};
        return (
          <div key={q.id} className="space-y-1.5">
            <label className="block text-sm font-semibold text-gray-800">
              {label(q)}{" "}
              {savedFlash[q.id] && <span className="text-krm-600 font-normal">{t("bonus.saved")}</span>}
            </label>

            {q.qtype === "team_select" && (
              <select
                className="input"
                disabled={closed}
                value={a.team_id ?? ""}
                onChange={(e) => save(q.id, { team_id: e.target.value ? Number(e.target.value) : null })}
              >
                <option value="">{t("bonus.select")}</option>
                {sortedTeams.map((team) => (
                  <option key={team.id} value={team.id}>
                    {team.flag_emoji} {teamName(team, lang)}
                  </option>
                ))}
              </select>
            )}

            {q.qtype === "text" && (
              <>
                <input
                  className="input"
                  disabled={closed}
                  list={`dl-${q.id}`}
                  placeholder={t("bonus.topscorer.placeholder")}
                  value={a.text_value ?? ""}
                  onChange={(e) => save(q.id, { text_value: e.target.value })}
                />
                <datalist id={`dl-${q.id}`}>
                  {TOPSCORER_SUGGESTIONS.map((s) => <option key={s} value={s} />)}
                </datalist>
              </>
            )}

            {q.qtype === "stage_select" && (
              <select
                className="input"
                disabled={closed}
                value={a.stage_value ?? ""}
                onChange={(e) => save(q.id, { stage_value: e.target.value || null })}
              >
                <option value="">{t("bonus.select")}</option>
                {STAGES.map((s) => (
                  <option key={s} value={s}>{t(`stage.${s}`)}</option>
                ))}
              </select>
            )}

            {q.qtype === "number" && (
              <>
                <input
                  className="input"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={1000}
                  disabled={closed}
                  value={a.number_value ?? ""}
                  onChange={(e) => save(q.id, { number_value: e.target.value === "" ? null : Number(e.target.value) })}
                />
                <p className="text-xs text-gray-500">{t("bonus.total_goals.help")}</p>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
