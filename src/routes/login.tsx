import { createFileRoute, useNavigate, useSearch } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import { AlertCircle, ArrowRight } from "lucide-react";

export const Route = createFileRoute("/login")({
  component: LoginPage,
});

function LoginPage() {
  const navigate = useNavigate();
  const search = useSearch({ from: "/login" }) as { auth_error?: string; error?: string };
  const urlError = search.auth_error || search.error || null;
  const [checking, setChecking] = useState(!urlError);

  const startSso = () => {
    const callbackUri = encodeURIComponent(`${window.location.origin}/callback`);
    window.location.href = `https://auth.zuup.dev/login?client_id=validate&redirect_uri=${callbackUri}&redirect_to=${callbackUri}`;
  };

  useEffect(() => {
    if (urlError) {
      setChecking(false);
      return;
    }
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) {
        navigate({ to: "/admin" });
        return;
      }
      startSso();
    });
  }, [navigate, urlError]);

  return (
    <div className="min-h-[100dvh] bg-[#050505] text-white flex flex-col">
      <Header />
      <main className="flex-1 flex items-center justify-center px-6 py-16">
        <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#0b0b0f] p-8 shadow-2xl space-y-5 text-center">
          <div className="w-12 h-12 rounded-xl bg-[#FF3D7F]/15 border border-[#FF3D7F]/35 text-[#FF3D7F] flex items-center justify-center mx-auto">
            {urlError ? (
              <AlertCircle className="w-6 h-6 text-red-400" />
            ) : (
              <img src="/zuupw.png" alt="Zuup" className="w-8 h-8 object-contain" />
            )}
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              {urlError ? "Sign-In Interrupted" : "Zuup Validate Admin"}
            </h1>
            <p className="text-sm text-zinc-400 mt-1.5">
              {urlError
                ? urlError
                : checking
                  ? "Redirecting securely to auth.zuup.dev..."
                  : "Authenticate with your Zuup administrator identity."}
            </p>
          </div>
          <Button
            onClick={startSso}
            className="zuup-btn w-full bg-[#FF3D7F] text-white hover:bg-[#e62e6e] font-semibold"
          >
            Continue with Zuup SSO <ArrowRight className="w-4 h-4 ml-2" />
          </Button>
        </div>
      </main>
    </div>
  );
}
