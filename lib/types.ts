import type { Stage } from "./scoring";

export interface Team {
  id: number;
  fifa_code: string;
  name_de: string;
  name_hr: string;
  flag_emoji: string;
  group_letter: string | null;
  is_heart_team: boolean;
}

export interface Match {
  id: number;
  stage: Stage;
  phase: 1 | 2 | 3;
  group_letter: string | null;
  matchday: number | null;
  kickoff_utc: string;
  home_team_id: number | null;
  away_team_id: number | null;
  home_placeholder: string | null;
  away_placeholder: string | null;
  venue: string | null;
  status: "scheduled" | "in_play" | "finished";
  score_home: number | null;
  score_away: number | null;
  winner_team_id: number | null;
  is_heart_match: boolean;
}

export interface Tip {
  user_id: string;
  match_id: number;
  tip_home: number;
  tip_away: number;
  advance_team_id: number | null;
  is_joker: boolean;
  updated_at: string;
}

export interface Profile {
  id: string;
  email: string;
  alias: string | null;
  language: "de" | "hr";
  department: "produktion" | "buero" | "sonstige" | null;
  pot_optin: boolean;
  pot_paid: boolean;
  email_reminders: boolean;
  is_admin: boolean;
  is_active: boolean;
  onboarded_at: string | null;
}

export interface BonusQuestion {
  id: string;
  qtype: "team_select" | "text" | "stage_select" | "number";
  points: number;
  deadline: string;
  sort: number;
  correct_team_id: number | null;
  correct_stage: string | null;
  correct_number: number | null;
  resolved: boolean;
}

export interface BonusAnswer {
  user_id: string;
  question_id: string;
  team_id: number | null;
  text_value: string | null;
  stage_value: string | null;
  number_value: number | null;
  is_correct: boolean | null;
}

export interface LeaderboardRow {
  user_id: string;
  alias: string;
  department: string | null;
  total_points: number;
  match_points: number;
  bonus_points: number;
  exact_count: number;
  tips_count: number;
  rank: number;
}

export interface Announcement {
  id: number;
  text_de: string;
  text_hr: string;
  active: boolean;
}
