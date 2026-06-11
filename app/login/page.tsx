"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

/** Login ist zweisprachig DE+HR gleichzeitig — Sprachwahl kommt erst im Onboarding. */
/** Supabase-Fehler → konkrete zweisprachige Meldung (DE + HR, da Sprache vor Login unbekannt). */
function describeAuthError(error: { status?: number; code?: string; message: string }): string {
  const code = error.code ?? "";
  if (error.status === 429 || code.includes("rate_limit")) {
    return "Zu viele Versuche — bitte in ein paar Minuten noch einmal probieren. / Previše pokušaja — pokušaj ponovno za nekoliko minuta.";
  }
  if (error.status === 500 || code === "unexpected_failure" || /sending|smtp|email/i.test(error.message)) {
    return "E-Mail-Versand ist gerade gestört — bitte später noch einmal versuchen oder Erich Bescheid geben. / Slanje e-maila trenutno ne radi — pokušaj kasnije ili javi Erichu.";
  }
  if (code === "email_address_invalid" || code === "validation_failed" || error.status === 400 || error.status === 422) {
    return "Diese E-Mail-Adresse wurde nicht akzeptiert — bitte auf Tippfehler prüfen. / Ova e-mail adresa nije prihvaćena — provjeri jesi li je točno upisao/la.";
  }
  if (error.status === 401 || error.status === 403) {
    return "Konfigurationsfehler der App — bitte Erich Bescheid geben. / Greška u konfiguraciji aplikacije — javi Erichu.";
  }
  return "Das hat nicht geklappt — bitte E-Mail prüfen und noch einmal versuchen. / Nešto nije u redu — provjeri adresu i pokušaj ponovno.";
}

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [errorDetail, setErrorDetail] = useState<string>("");
  const [code, setCode] = useState("");
  const [codeState, setCodeState] = useState<"idle" | "checking" | "error">("idle");

  async function sendLink(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    setErrorMsg("");
    setErrorDetail("");
    const cleanEmail = email.trim().toLowerCase();
    try {
      localStorage.setItem("krm_login_email", cleanEmail); // für Resend-Seite vorausfüllen
    } catch {}
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOtp({
      email: cleanEmail,
      options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) {
      // Originalantwort vollständig loggen — für Ferndiagnose entscheidend
      console.error(
        "signInWithOtp failed:",
        JSON.stringify({ status: error.status, code: (error as { code?: string }).code, message: error.message })
      );
      setErrorMsg(describeAuthError(error as { status?: number; code?: string; message: string }));
      setErrorDetail(`${error.status ?? "?"}${(error as { code?: string }).code ? ` · ${(error as { code?: string }).code}` : ""}`);
      setState("error");
      return;
    }
    setState("sent");
  }

  /** Zweiter Weg: 6-stelliger Code aus der Mail (scanner-sicher, geräteunabhängig) */
  async function verifyCode(e: React.FormEvent) {
    e.preventDefault();
    if (code.trim().length !== 6) return;
    setCodeState("checking");
    const supabase = createClient();
    const { error } = await supabase.auth.verifyOtp({
      email: email.trim().toLowerCase(),
      token: code.trim(),
      type: "email",
    });
    if (error) {
      console.error("verifyOtp(code) failed:", JSON.stringify({ status: error.status, message: error.message }));
      setCodeState("error");
      return;
    }
    window.location.assign("/"); // volle Navigation → Server liest frische Session-Cookies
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
              Öffne die Mail und tippe auf <strong>„Jetzt anmelden“</strong> — kein Passwort nötig.
            </p>
            <p className="text-sm text-gray-600">
              Otvori e-mail i klikni <strong>„Prijavi se“</strong> — lozinka nije potrebna.
            </p>

            <form onSubmit={verifyCode} className="pt-2 space-y-2 border-t border-gray-100">
              <p className="text-sm font-semibold text-gray-700 pt-2">
                Oder gib den 6-stelligen Code aus der Mail ein:
                <br />
                <span className="font-normal">Ili upiši 6-znamenkasti kod iz e-maila:</span>
              </p>
              <input
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={6}
                autoComplete="one-time-code"
                className="input text-center text-2xl font-extrabold tracking-[0.4em]"
                placeholder="••••••"
                value={code}
                onChange={(e) => {
                  setCode(e.target.value.replace(/\D/g, ""));
                  setCodeState("idle");
                }}
              />
              <button
                type="submit"
                disabled={code.length !== 6 || codeState === "checking"}
                className="btn-primary w-full"
              >
                {codeState === "checking" ? "Prüfe … / Provjeravam …" : "Mit Code anmelden / Prijava kodom"}
              </button>
              {codeState === "error" && (
                <p className="text-sm text-red-600">
                  Code falsch oder abgelaufen — neu anfordern unten. / Kod je pogrešan ili istekao — zatraži novi.
                </p>
              )}
            </form>

            <p className="text-xs text-gray-400 pt-2">
              Nichts angekommen? Spam-Ordner prüfen. / Ništa nije stiglo? Provjeri spam.
            </p>
            <button className="btn-ghost w-full" onClick={() => { setState("idle"); setCode(""); setCodeState("idle"); }}>
              Andere E-Mail / Neue Mail anfordern · Druga adresa / Novi e-mail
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
              <div className="rounded-lg bg-red-50 border border-red-200 p-3">
                <p className="text-sm font-medium text-red-700">{errorMsg}</p>
                {errorDetail && <p className="text-xxs text-red-400 mt-1">Code: {errorDetail}</p>}
              </div>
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
