import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ResendForm } from "@/components/ResendForm";

export const dynamic = "force-dynamic";

/**
 * Scanner-feste Login-Bestätigung:
 * Die Magic-Link-Mail verlinkt hierher ({{ .SiteURL }}/auth/confirm?token_hash=…&type=email).
 * Der GET-Aufruf verbraucht NICHTS — Mail-Scanner laufen ins Leere.
 * Erst der Button-Klick (POST, Server Action) ruft verifyOtp auf und setzt die Session-Cookies.
 */
export default function ConfirmPage({
  searchParams,
}: {
  searchParams: { token_hash?: string; type?: string; error?: string };
}) {
  const tokenHash = searchParams.token_hash ?? "";
  const showError = searchParams.error === "1" || !tokenHash;

  async function confirmLogin(formData: FormData) {
    "use server";
    const th = String(formData.get("token_hash") ?? "");
    if (!th) redirect("/auth/confirm?error=1");
    const supabase = createClient();
    const { error } = await supabase.auth.verifyOtp({ type: "email", token_hash: th });
    if (error) {
      console.error("verifyOtp(token_hash) failed:", JSON.stringify({ status: error.status, code: (error as { code?: string }).code, message: error.message }));
      redirect("/auth/confirm?error=1");
    }
    redirect("/"); // Erstlogin → Layout schickt zu /onboarding; sonst Tipp-Tab
  }

  return (
    <main className="min-h-dvh flex flex-col items-center justify-center px-6 py-10 bg-gradient-to-b from-krm-700 to-krm-900">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8 text-white">
          <div className="text-5xl mb-3">⚽</div>
          <h1 className="text-3xl font-extrabold tracking-tight">KRM Tipp-Arena 26</h1>
        </div>

        {showError ? (
          <div className="card p-6 space-y-4">
            <div className="text-4xl text-center">⏱️</div>
            <h2 className="text-lg font-bold text-center">
              Dieser Link wurde schon verwendet oder ist abgelaufen.
            </h2>
            <p className="text-sm text-gray-600 text-center">
              Ovaj link je već iskorišten ili je istekao.
            </p>
            <p className="text-xs text-gray-500 text-center">
              Kein Problem — fordere einfach einen neuen an. / Nema problema — zatraži novi.
            </p>
            <ResendForm />
          </div>
        ) : (
          <form action={confirmLogin} className="card p-6 space-y-4 text-center">
            <input type="hidden" name="token_hash" value={tokenHash} />
            <div className="text-4xl">👋</div>
            <h2 className="text-lg font-bold">Fast geschafft! / Još samo korak!</h2>
            <p className="text-sm text-gray-600">
              Tippe auf den Button, um dich anzumelden.
              <br />
              Klikni na gumb za prijavu.
            </p>
            <button type="submit" className="btn-primary w-full text-lg">
              Jetzt anmelden / Prijavi se
            </button>
            <p className="text-xs text-gray-400">
              Falls du keinen Login angefordert hast, schließe diese Seite einfach.
              <br />
              Ako nisi tražio/la prijavu, jednostavno zatvori ovu stranicu.
            </p>
          </form>
        )}
      </div>
    </main>
  );
}
