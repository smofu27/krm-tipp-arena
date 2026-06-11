"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useI18n } from "@/lib/i18n";
import { teamName } from "@/lib/format";
import type { BonusQuestion, Team } from "@/lib/types";

const STAGES = ["group", "r32", "r16", "qf", "sf", "final", "champion"] as const;

/** Bonusfragen auflösen. Torschützenkönig: Freitext-Antworten einzeln werten. */
export function AdminBonus({ questions, teams }: { questions: BonusQuestion[]; teams: Team[] }) {
  const { lang, t } = useI18n();
  const supabase = useMemo(() => createClient(), []);
  const [drafts, setDrafts] = useState<Record<string, { team?: string; stage?: string; num?: string; resolved: boolean }>>(
    () => Object.fromEntries(questions.map((q) => [q.id, {
      team: q.correct_team_id?.toString() ?? "", stage: q.correct_stage ?? "",
      num: q.correct_number?.toString() ?? "", resolved: q.resolved,
    }]))
  );
  const [textAnswers, setTextAnswers] = useState<{ user_id: string; alias?: string; text_value: string; is_correct: boolean | null }[]>([]);
  const [msg, setMsg] = useState<Record<string, string>>({});

  useEffect(() => {
    // Freitext-Antworten (Torschützenkönig) inkl. Alias über bonus_public + eigene Wertung
    async function load() {
      const { data: pub } = await supabase.from("bonus_public").select("user_id, alias, text_value").eq("question_id", "topscorer");
      const { data: own } = await supabase.from("bonus_answers").select("user_id, text_value, is_correct").eq("question_id", "topscorer");
      const correctness = new Map((own ?? []).map((o: any) => [o.user_id, o.is_correct]));
      setTextAnswers(((pub ?? []) as any[])
        .filter((p) => p.text_value)
        .map((p) => ({ ...p, is_correct: correctness.get(p.user_id) ?? null })));
    }
    load();
  }, [supabase]);

  async function saveQuestion(q: BonusQuestion) {
    const d = drafts[q.id];
    const patch: Record<string, unknown> = { resolved: d.resolved };
    if (q.qtype === "team_select") patch.correct_team_id = d.team ? Number(d.team) : null;
    if (q.qtype === "stage_select") patch.correct_stage = d.stage || null;
    if (q.qtype === "number") patch.correct_number = d.num ? Number(d.num) : null;
    const { error } = await supabase.from("bonus_questions").update(patch).eq("id", q.id);
    if (!error) await supabase.rpc("log_admin_action", { p_action: "bonus_resolved", p_entity: `bonus:${q.id}`, p_details: patch as any });
    setMsg((s) => ({ ...s, [q.id]: error ? `❌ ${error.message}` : "✓" }));
    setTimeout(() => setMsg((s) => ({ ...s, [q.id]: "" })), 2500);
  }

  async function toggleTextCorrect(userId: string, value: boolean) {
    setTextAnswers((rows) => rows.map((r) => (r.user_id === userId ? { ...r, is_correct: value } : r)));
    await supabase.from("bonus_answers").update({ is_correct: value }).eq("user_id", userId).eq("question_id", "topscorer");
  }

  const sortedTeams = [...teams].sort((a, b) => teamName(a, lang).localeCompare(teamName(b, lang)));

  return (
    <div className="space-y-3">
      {questions.map((q) => {
        const d = drafts[q.id];
        return (
          <div key={q.id} className="card p-3 space-y-2">
            <div className="font-semibold text-sm">
              {q.id === "champion" ? t("bonus.champion") : q.id === "topscorer" ? t("bonus.topscorer")
               : q.id === "total_goals" ? t("bonus.total_goals") : t(`bonus.${q.id}`)}
              <span className="text-gray-400 font-normal"> · {q.points} P.</span>
            </div>

            {q.qtype === "team_select" && (
              <select className="input" value={d.team}
                      onChange={(e) => setDrafts((s) => ({ ...s, [q.id]: { ...d, team: e.target.value } }))}>
                <option value="">—</option>
                {sortedTeams.map((team) => <option key={team.id} value={team.id}>{team.flag_emoji} {teamName(team, lang)}</option>)}
              </select>
            )}
            {q.qtype === "stage_select" && (
              <select className="input" value={d.stage}
                      onChange={(e) => setDrafts((s) => ({ ...s, [q.id]: { ...d, stage: e.target.value } }))}>
                <option value="">—</option>
                {STAGES.map((s) => <option key={s} value={s}>{t(`stage.${s}`)}</option>)}
              </select>
            )}
            {q.qtype === "number" && (
              <input className="input" inputMode="numeric" value={d.num} placeholder="z. B. 178"
                     onChange={(e) => setDrafts((s) => ({ ...s, [q.id]: { ...d, num: e.target.value } }))} />
            )}
            {q.qtype === "text" && (
              <div className="space-y-1 max-h-64 overflow-y-auto border rounded-xl p-2">
                <p className="text-xs text-gray-500">{t("admin.bonus.topscorer.help")}</p>
                {textAnswers.length === 0 && <p className="text-xs text-gray-400">—</p>}
                {textAnswers.map((row) => (
                  <label key={row.user_id} className="flex items-center gap-2 text-sm min-h-[36px]">
                    <input type="checkbox" className="w-5 h-5 accent-krm-600" checked={!!row.is_correct}
                           onChange={(e) => toggleTextCorrect(row.user_id, e.target.checked)} />
                    <span className="font-medium">{row.text_value}</span>
                    <span className="text-xs text-gray-400 ml-auto">{row.alias}</span>
                  </label>
                ))}
              </div>
            )}

            <div className="flex items-center gap-3">
              <label className="flex items-center gap-1.5 text-sm">
                <input type="checkbox" className="w-5 h-5 accent-krm-600" checked={d.resolved}
                       onChange={(e) => setDrafts((s) => ({ ...s, [q.id]: { ...d, resolved: e.target.checked } }))} />
                Gewertet / Bodovano
              </label>
              <button className="btn-primary !min-h-[40px] text-sm flex-1" onClick={() => saveQuestion(q)}>{t("admin.save")}</button>
              {msg[q.id] && <span className="text-xs font-semibold text-krm-700">{msg[q.id]}</span>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
