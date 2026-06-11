"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

/** Login ist zweisprachig DE+HR gleichzeitig — Sprachwahl kommt erst im Onboarding. */
export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");

  async function sendLink(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
    });
    setState(error ? "error" : "sent");
  }

  return (
    <main className="min-h-dvh flex flex-col items-center justify-center px-6 py-10 bg-gradient-to-b from-krm-700 to-krm-900">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8 text-white">
          <div className="text-5xl mb-3">⚽</div>
          <h1 className="text-3xl font-extrabold tracking-tight">KRM Tipp-Arena 26</h1>
          <p className="mt-2 text-krm-100">Das WM-Tippspiel der KRM · KRM-ovo SP natjecanje</p>
        </div>

        {state === "sent" ? (
          <div className="card p-6 text-center space-y-3">
            <div className="text-4xl">📬</div>
            <h2 className="text-lg font-bold">E-Mail ist unterwegs! / E-mail je na putu!</h2>
            <p className="text-sm text-gray-600">
              Öffne die Mail auf diesem Handy und tippe auf den Link — kein Passwort nötig.
            </p>
            <p className="text-sm text-gray-600">
              Otvori e-mail na ovom mobitelu i klikni na link — lozinka nije potrebna.
            </p>
            <p className="text-xs text-gray-400 pt-2">
              Nichts angekommen? Spam-Ordner prüfen. / Ništa nije stiglo? Provjeri spam.
            </p>
            <button className="btn-ghost w-full" onClick={() => setState("idle")}>
              Andere E-Mail / Druga adresa
            </button>
          </div>
        ) : (
          <form onSubmit={sendLink} className="card p-6 space-y-4">
            <label className="block">
              <span className="text-sm font-semibold text-gray-700">
                Deine E-Mail-Adresse / Tvoja e-mail adresa
              </span>
              <input
                type="email"
                required
                autoComplete="email"
                inputMode="email"
                className="input mt-1"
                placeholder="name@beispiel.at"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <button type="submit" disabled={state === "sending"} className="btn-primary w-full text-lg">
              {state === "sending" ? "Wird gesendet … / Šaljem …" : "Login-Link senden / Pošalji link"}
            </button>
            {state === "error" && (
              <p className="text-sm text-red-600">
                Das hat nicht geklappt — bitte E-Mail prüfen. / Nešto nije u redu — provjeri adresu.
              </p>
            )}
            <p className="text-xs text-gray-500">
              Du bekommst einen Anmelde-Link per E-Mail. Kein Passwort, keine App-Installation.
              <br />
              Dobit ćeš link za prijavu e-mailom. Bez lozinke, bez instalacije.
            </p>
          </form>
        )}
      </div>
    </main>
  );
}
