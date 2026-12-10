import { createFileRoute, useNavigate, useSearch } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Header } from "@/components/Header";

export const Route = createFileRoute("/callback")({
  component: CallbackPage,
});

function CallbackPage() {
  const nav = useNavigate();
  const search = useSearch({ from: "/callback" }) as {
    code?: string;
    token?: string;
    auth_error?: string;
    error?: string;
  };
  const [error, setError] = useState<string | null>(search.auth_error || search.error || null);

  useEffect(() => {
    if (search.auth_error || search.error) return;

    async function completeAuth() {
      try {
        const hashParams =
          typeof window !== "undefined"
            ? new URLSearchParams(window.location.hash.replace(/^#/, ""))
            : new URLSearchParams();
        const hashAccess = hashParams.get("access_token");
        const hashRefresh = hashParams.get("refresh_token");

        if (search.token || hashAccess) {
          const access = search.token || hashAccess!;
          const refresh = hashRefresh || access;
          const { error: sessionError } = await supabase.auth.setSession({
            access_token: access,
            refresh_token: refresh,
          });
          if (sessionError) throw sessionError;
          nav({ to: "/admin", replace: true });
          return;
        }

        if (!search.code) {
          throw new Error("No authorization code or session token was returned.");
        }

        const response = await fetch("https://auth.zuup.dev/api/oauth/token", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            code: search.code,
            client_id: "validate",
            redirect_uri: `${window.location.origin}/callback`,
          }),
        });

        const data = (await response.json()) as {
          access_token?: string;
          token?: string;
          refresh_token?: string;
          message?: string;
          error?: string;
        };

        if (!response.ok) {
          throw new Error(
            data.message || data.error || `Token exchange failed (${response.status})`,
          );
        }

        const accessToken = data.access_token || data.token;
        const refreshToken = data.refresh_token || accessToken;
        if (!accessToken || !refreshToken) {
          throw new Error("Zuup Auth returned an incomplete session payload.");
        }

        const { error: sessionError } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });
        if (sessionError) throw sessionError;
        nav({ to: "/admin", replace: true });
      } catch (err) {
        setError(err instanceof Error ? err.message : "Authentication failed during sign-in.");
      }
    }

    completeAuth();
  }, [search.code, search.token, search.auth_error, search.error, nav]);

  return (
    <div className="min-h-[100dvh] bg-[#050505] text-white flex flex-col">
      <Header />
      <main className="flex-1 flex items-center justify-center px-6 py-16 text-center">
        {error ? (
          <div className="w-full max-w-md rounded-2xl border border-red-500/30 bg-red-500/10 p-8 shadow-2xl">
            <h2 className="text-xl font-bold text-red-200 mb-2">Authentication Failed</h2>
            <p className="text-red-300/80 text-sm mb-6">{error}</p>
            <button
              onClick={() => nav({ to: "/login", replace: true })}
              className="zuup-btn px-6 py-2.5 rounded-lg bg-[#FF3D7F] text-white font-semibold text-sm hover:bg-[#e62e6e]"
            >
              Try Again
            </button>
          </div>
        ) : (
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#0b0b0f] p-8 shadow-2xl">
            <div className="w-9 h-9 border-2 border-[#FF3D7F] border-t-transparent rounded-full animate-spin mx-auto mb-5" />
            <h1 className="text-xl font-bold mb-1">Completing Sign In</h1>
            <p className="text-zinc-400 text-sm">Verifying session with auth.zuup.dev...</p>
          </div>
        )}
      </main>
    </div>
  );
}
