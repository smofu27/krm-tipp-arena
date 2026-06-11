"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

/** Neuen Magic Link anfordern — E-Mail vorausgefüllt, falls auf diesem Gerät bekannt. */
export function ResendForm() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");

  useEffect(() => {
    try {
      const saved = localStorage.getItem("krm_login_email");
      if (saved) setEmail(saved);
    } catch {}
  }, []);

  async function resend(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) {
      console.error("resend signInWithOtp failed:", JSON.stringify({ status: error.status, message: error.message }));
      setState("error");
      return;
    }
    setState("sent");
  }

  if (state === "sent") {
    return (
      <p className="text-sm font-semibold text-krm-700 text-center">
        📬 Neue Mail ist unterwegs — Posteingang öffnen und Button antippen (oder Code eingeben).
        <br />
        Novi e-mail je na putu — otvori ga i klikni gumb (ili upiši kod).
      </p>
    );
  }

  return (
    <form onSubmit={resend} className="space-y-3">
      <input
        type="email"
        required
        autoComplete="email"
        inputMode="email"
        className="input"
        placeholder="name@beispiel.at"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      <button type="submit" disabled={state === "sending"} className="btn-primary w-full">
        {state === "sending" ? "Wird gesendet … / Šaljem …" : "Neuen Link anfordern / Zatraži novi link"}
      </button>
      {state === "error" && (
        <p className="text-sm text-red-600 text-center">
          Das hat nicht geklappt — bitte kurz warten und erneut versuchen. / Nije uspjelo — pričekaj malo i pokušaj ponovno.
        </p>
      )}
    </form>
  );
}
