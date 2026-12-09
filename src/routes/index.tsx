import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Header } from "@/components/Header";
import { ShieldCheck, ScanLine, FileSpreadsheet, Layers, ArrowRight, CheckCircle2, Search } from "lucide-react";

export const Route = createFileRoute("/")({
  component: Index,
});

/* eslint-disable @typescript-eslint/no-explicit-any */
function Index() {
  const [code, setCode] = useState("");
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const navigate = useNavigate();
  const scannerRef = useRef<any>(null);

  const submit = (val: string) => {
    const cleaned = val.trim().toUpperCase();
    if (!cleaned) return;
    navigate({ to: "/v/$code", params: { code: cleaned } });
  };

  useEffect(() => {
    if (!scanning) return;
    let cancelled = false;
    let scanner: any = null;
    setScanError(null);
    (async () => {
      const { Html5Qrcode } = await import("html5-qrcode");
      if (cancelled) return;
      scanner = new Html5Qrcode("qr-reader");
      scannerRef.current = scanner;

      const onScan = (decoded: string) => {
        let val = decoded;
        try {
          const u = new URL(decoded);
          const seg = u.pathname.split("/").filter(Boolean);
          val = seg[seg.length - 1] || decoded;
        } catch {
          // Raw code text
        }
        if (scanner) {
          scanner
            .stop()
            .then(() => submit(val))
            .catch(() => submit(val));
        } else {
          submit(val);
        }
      };

      try {
        await scanner.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 240, height: 240 } },
          onScan,
          () => {},
        );
      } catch {
        if (cancelled) return;
        try {
          const devices = await Html5Qrcode.getCameras();
          if (devices && devices.length > 0) {
            await scanner.start(
              devices[0].id,
              { fps: 10, qrbox: { width: 240, height: 240 } },
              onScan,
              () => {},
            );
          } else {
            throw new Error("No camera available for QR scanning.");
          }
        } catch (err) {
          setScanError(err instanceof Error ? err.message : "Unable to start camera.");
          setScanning(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      if (scanner) {
        scanner.stop().catch(() => {});
        scanner.clear?.();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scanning]);

  return (
    <div className="min-h-[100dvh] bg-[#09090b] text-zinc-100 font-sans">
      <Header />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pb-24">
        {/* Hero */}
        <section id="verify" className="pt-8 pb-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 text-xs font-mono uppercase tracking-wider">
              <ShieldCheck className="w-3.5 h-3.5" />
              Zuup Credential Ledger
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-none text-white">
              Verify Zuup Credentials Instantly.
            </h1>

            <p className="text-zinc-400 text-base sm:text-lg max-w-xl leading-relaxed">
              Query the live verification ledger by certificate ID or QR scan, and export tamper-evident proof PDFs in one click.
            </p>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                submit(code);
              }}
              className="flex flex-col sm:flex-row gap-3 pt-1"
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="Enter code (e.g. ZUP-9A4B-7C2E)"
                  aria-label="Certificate code"
                  className="w-full h-12 bg-[#111114] border border-white/15 rounded-lg pl-10 pr-4 font-mono text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <button
                type="submit"
                className="h-12 px-6 rounded-lg bg-emerald-500 text-zinc-950 font-semibold text-sm hover:bg-emerald-400 transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
              >
                Verify Code <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setScanning((s) => !s)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-white/15 bg-[#111114] text-sm text-zinc-200 hover:bg-zinc-900 transition-colors"
              >
                <ScanLine className="w-4 h-4 text-emerald-400" />
                {scanning ? "Stop QR Scanner" : "Scan QR Code"}
              </button>
              <Link
                to="/admin"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-white/10 text-sm text-zinc-400 hover:text-white transition-colors"
              >
                Issue Certificates
              </Link>
            </div>

            {scanError && (
              <div className="p-3 rounded-lg border border-red-500/30 bg-red-500/10 text-red-200 text-xs">
                {scanError}
              </div>
            )}

            {scanning && (
              <div className="relative rounded-xl overflow-hidden border border-white/15 bg-black max-w-sm">
                <div id="qr-reader" className="w-full" />
                <div className="scanner-laser" />
              </div>
            )}
          </div>

          <div className="lg:col-span-6">
            <div className="rounded-xl border border-white/10 bg-[#111114] p-6 shadow-2xl space-y-5">
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <div>
                  <div className="text-xs font-mono text-zinc-500 uppercase">Verification Record</div>
                  <div className="text-sm font-mono text-white mt-0.5">ZUP-EDGE-VERIFIED</div>
                </div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Authentic
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-lg bg-[#09090b] border border-white/10">
                  <div className="text-zinc-500 font-mono uppercase">Issuer</div>
                  <div className="text-zinc-100 font-semibold mt-1">Zuup Auth Edge</div>
                </div>
                <div className="p-3.5 rounded-lg bg-[#09090b] border border-white/10">
                  <div className="text-zinc-500 font-mono uppercase">Database</div>
                  <div className="text-zinc-100 font-semibold mt-1">Supabase RLS Ledger</div>
                </div>
                <div className="p-3.5 rounded-lg bg-[#09090b] border border-white/10">
                  <div className="text-zinc-500 font-mono uppercase">Format</div>
                  <div className="text-zinc-100 font-semibold mt-1">QR + Signed PDF Proof</div>
                </div>
                <div className="p-3.5 rounded-lg bg-[#09090b] border border-white/10">
                  <div className="text-zinc-500 font-mono uppercase">SSO Scope</div>
                  <div className="text-zinc-100 font-semibold mt-1">auth.zuup.dev OIDC</div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Architecture Pillars */}
        <section id="features" className="pt-16 border-t border-white/10">
          <div className="mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">Issuance &amp; Verification Infrastructure</h2>
            <p className="text-zinc-400 text-sm mt-2 max-w-2xl">
              Built for workshops, fellowships, and cohorts across the Zuup ecosystem.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="p-6 rounded-xl border border-white/10 bg-[#111114] space-y-2.5">
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
              <h3 className="text-base font-semibold text-white">Public Ledger Lookup</h3>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Every issued certificate gets an immutable code resolved live at <code className="font-mono text-zinc-200">/v/CODE</code> with downloadable A5 PDF proof.
              </p>
            </div>
            <div id="studio" className="p-6 rounded-xl border border-white/10 bg-[#111114] space-y-2.5">
              <Layers className="w-5 h-5 text-emerald-400" />
              <h3 className="text-base font-semibold text-white">Visual Mailmerge Studio</h3>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Drag dynamic recipient fields, embed QR codes onto custom templates, and export print-ready PDFs straight from the browser.
              </p>
            </div>
            <div className="p-6 rounded-xl border border-white/10 bg-[#111114] space-y-2.5">
              <FileSpreadsheet className="w-5 h-5 text-emerald-400" />
              <h3 className="text-base font-semibold text-white">Bulk CSV &amp; RBAC</h3>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Import CSV rosters to mint hundreds of codes in a single transaction, gated by server-side Zuup SSO admin verification.
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
