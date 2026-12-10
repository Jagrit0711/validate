import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Header } from "@/components/Header";
import { supabase, type ValidateRow } from "@/lib/supabase";
import {
  ShieldCheck,
  ShieldX,
  ScanLine,
  FileSpreadsheet,
  Layers,
  ArrowRight,
  CheckCircle2,
  Search,
  QrCode,
  FileCheck2,
  MousePointer2,
  Lock,
} from "lucide-react";

export const Route = createFileRoute("/")({
  component: Index,
});

/* eslint-disable @typescript-eslint/no-explicit-any */
function Index() {
  const [code, setCode] = useState("");
  const [verifyMode, setVerifyMode] = useState<"single" | "bulk">("single");
  const [bulkInput, setBulkInput] = useState("");
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkResults, setBulkResults] = useState<Array<{
    code: string;
    row: ValidateRow | null;
  }> | null>(null);
  const [totalIssued, setTotalIssued] = useState<number | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [specimenTab, setSpecimenTab] = useState<"ledger" | "pdf" | "qr">("ledger");
  const navigate = useNavigate();
  const scannerRef = useRef<any>(null);

  useEffect(() => {
    supabase
      .from("validate")
      .select("id", { count: "exact", head: true })
      .then(({ count }) => {
        if (typeof count === "number") setTotalIssued(count);
      });
  }, []);

  const submit = (val: string) => {
    const cleaned = val.trim().toUpperCase();
    if (!cleaned) return;
    navigate({ to: "/v/$code", params: { code: cleaned } });
  };

  const runBulkVerify = async () => {
    const tokens = Array.from(
      new Set(
        bulkInput
          .split(/[\r\n,;|\s]+/)
          .map((t) => t.trim().toUpperCase())
          .filter((t) => t.length >= 4),
      ),
    ).slice(0, 100);
    if (!tokens.length) return;
    setBulkBusy(true);
    try {
      const { data } = await supabase.from("validate").select("*").in("code", tokens);
      const map = new Map<string, ValidateRow>();
      for (const r of (data || []) as ValidateRow[]) {
        map.set(r.code.toUpperCase(), r);
      }
      setBulkResults(tokens.map((t) => ({ code: t, row: map.get(t) ?? null })));
    } finally {
      setBulkBusy(false);
    }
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
    <div className="min-h-[100dvh] bg-[#050505] text-white font-sans relative overflow-x-hidden">
      {/* Subtle ambient glow strictly aligned with Zuup Pink */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-[540px] opacity-30"
        style={{
          background:
            "radial-gradient(60% 55% at 75% 10%, rgba(255, 61, 127, 0.22), transparent 70%)",
        }}
      />

      <Header />

      <main className="relative z-10 max-w-7xl mx-auto px-6">
        {/* HERO — fits cleanly within initial viewport */}
        <section
          id="verify"
          className="pt-8 lg:pt-14 pb-16 min-h-[calc(100dvh-5rem)] flex items-center"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center w-full">
            <div className="lg:col-span-6 space-y-6">
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md border border-[#FF3D7F]/35 bg-[#FF3D7F]/10 text-[#ff8ab3] text-xs font-mono uppercase tracking-wider">
                  <img src="/zuupw.png" alt="" className="w-3.5 h-3.5 object-contain" />
                  Zuup Credential Ledger
                </div>
                {totalIssued !== null && (
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-white/10 bg-[#0b0b0f] text-zinc-300 text-xs font-mono">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    {totalIssued.toLocaleString()} minted
                  </div>
                )}
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-[3.75rem] font-bold tracking-tight leading-[1.04] text-white">
                Verify Zuup Credentials Instantly.
              </h1>

              <p className="text-zinc-400 text-base sm:text-lg max-w-[46ch] leading-relaxed">
                Look up one code, batch-verify up to 100 codes at once, or scan a QR seal against
                Zuup&apos;s live cryptographic ledger.
              </p>

              <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#0b0b0f] border border-white/10 text-xs">
                <button
                  type="button"
                  onClick={() => setVerifyMode("single")}
                  className={`px-3 py-1.5 rounded-md font-medium transition-colors ${verifyMode === "single" ? "bg-[#FF3D7F] text-white" : "text-zinc-400 hover:text-white"}`}
                >
                  Single Code
                </button>
                <button
                  type="button"
                  onClick={() => setVerifyMode("bulk")}
                  className={`px-3 py-1.5 rounded-md font-medium transition-colors ${verifyMode === "bulk" ? "bg-[#FF3D7F] text-white" : "text-zinc-400 hover:text-white"}`}
                >
                  Bulk Check (up to 100)
                </button>
              </div>

              {verifyMode === "single" ? (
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
                      placeholder="Enter code (e.g. ZUP-79MT-3QQU)"
                      aria-label="Certificate code"
                      className="w-full h-12 bg-[#0b0b0f] border border-white/15 rounded-lg pl-10 pr-4 font-mono text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#FF3D7F] transition-colors"
                    />
                  </div>
                  <button
                    type="submit"
                    className="zuup-btn h-12 px-6 rounded-lg bg-[#FF3D7F] text-white font-semibold text-sm hover:bg-[#e62e6e] inline-flex items-center justify-center gap-2 whitespace-nowrap shadow-[0_0_24px_rgba(255,61,127,0.3)]"
                  >
                    Verify Code <ArrowRight className="w-4 h-4" />
                  </button>
                </form>
              ) : (
                <div className="space-y-2.5 pt-1">
                  <textarea
                    rows={3}
                    value={bulkInput}
                    onChange={(e) => setBulkInput(e.target.value)}
                    placeholder="Paste certificate codes separated by newline or comma (e.g. ZUP-79MT-3QQU, ZUP-DEMO-2026)"
                    className="w-full bg-[#0b0b0f] border border-white/15 rounded-lg p-3 font-mono text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#FF3D7F]"
                  />
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <button
                      type="button"
                      disabled={bulkBusy || !bulkInput.trim()}
                      onClick={runBulkVerify}
                      className="zuup-btn h-10 px-5 rounded-lg bg-[#FF3D7F] text-white font-semibold text-xs hover:bg-[#e62e6e] disabled:opacity-50"
                    >
                      {bulkBusy ? "Checking Ledger…" : "Verify All Codes"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setBulkInput("ZUP-79MT-3QQU\nZUP-INVALID-001");
                      }}
                      className="zuup-btn h-10 px-3.5 rounded-lg border border-white/15 text-xs font-mono text-zinc-300 hover:border-white/30"
                    >
                      Load Sample Batch
                    </button>
                  </div>
                  {bulkResults && (
                    <div className="rounded-xl border border-white/10 bg-[#0b0b0f] divide-y divide-white/5 max-h-48 overflow-y-auto">
                      {bulkResults.map((item) => (
                        <div
                          key={item.code}
                          className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <span className="font-mono font-semibold text-white">{item.code}</span>
                            {item.row && (
                              <span className="text-zinc-400 ml-2 truncate">
                                · {item.row.name} ({item.row.issued_for})
                              </span>
                            )}
                          </div>
                          {item.row ? (
                            <Link
                              to="/v/$code"
                              params={{ code: item.code }}
                              className="inline-flex items-center gap-1 text-emerald-400 font-semibold shrink-0 hover:underline"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" /> Valid ↗
                            </Link>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-red-400 font-mono shrink-0">
                              <ShieldX className="w-3.5 h-3.5" /> Not Found
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setScanning((s) => !s)}
                  className="zuup-btn inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-white/15 bg-[#0b0b0f] text-sm text-zinc-200 hover:border-[#FF3D7F]/50"
                >
                  <ScanLine className="w-4 h-4 text-[#FF3D7F]" />
                  {scanning ? "Stop QR Scanner" : "Scan QR Code"}
                </button>
                <button
                  type="button"
                  onClick={() => submit("ZUP-79MT-3QQU")}
                  className="zuup-btn inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-white/10 text-xs font-mono text-zinc-400 hover:text-white hover:border-white/25"
                >
                  Sample: ZUP-79MT-3QQU
                </button>
                <Link
                  to="/admin"
                  className="zuup-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm text-zinc-400 hover:text-[#FF3D7F] transition-colors"
                >
                  Open Studio <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {scanError && (
                <div className="p-3 rounded-lg border border-red-500/30 bg-red-500/10 text-red-200 text-xs">
                  {scanError}
                </div>
              )}

              {scanning && (
                <div className="relative rounded-xl overflow-hidden border border-[#FF3D7F]/40 bg-black max-w-sm">
                  <div id="qr-reader" className="w-full" />
                  <div className="scanner-laser" />
                </div>
              )}
            </div>

            {/* Interactive Credential Specimen Card */}
            <div className="lg:col-span-6">
              <div className="rounded-2xl border border-white/12 bg-[#0b0b0f] p-6 shadow-2xl space-y-5">
                <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-4 flex-wrap">
                  <div className="flex items-center gap-2 bg-[#050505] p-1 rounded-lg border border-white/10">
                    {(
                      [
                        { id: "ledger", label: "Ledger Proof" },
                        { id: "pdf", label: "A5 PDF Export" },
                        { id: "qr", label: "QR Seal" },
                      ] as const
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setSpecimenTab(t.id)}
                        className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                          specimenTab === t.id
                            ? "bg-[#FF3D7F] text-white"
                            : "text-zinc-400 hover:text-white"
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Authentic
                  </span>
                </div>

                {specimenTab === "ledger" && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-[11px] font-mono text-zinc-500 uppercase">
                          Certificate Identifier
                        </div>
                        <div className="text-lg font-mono font-semibold text-white mt-0.5">
                          ZUP-79MT-3QQU
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-[11px] font-mono text-zinc-500 uppercase">
                          Issuer Gate
                        </div>
                        <div className="text-xs font-mono text-[#ff8ab3] mt-0.5">
                          auth.zuup.dev OIDC
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div className="p-3.5 rounded-xl bg-[#050505] border border-white/10">
                        <div className="text-zinc-500 font-mono uppercase text-[10px]">
                          Storage Layer
                        </div>
                        <div className="text-zinc-100 font-semibold mt-1">Supabase RLS Table</div>
                      </div>
                      <div className="p-3.5 rounded-xl bg-[#050505] border border-white/10">
                        <div className="text-zinc-500 font-mono uppercase text-[10px]">Runtime</div>
                        <div className="text-zinc-100 font-semibold mt-1">Cloudflare Workers</div>
                      </div>
                      <div className="p-3.5 rounded-xl bg-[#050505] border border-white/10">
                        <div className="text-zinc-500 font-mono uppercase text-[10px]">
                          Batch Engine
                        </div>
                        <div className="text-zinc-100 font-semibold mt-1">Chunked SQL + ZIP</div>
                      </div>
                      <div className="p-3.5 rounded-xl bg-[#050505] border border-white/10">
                        <div className="text-zinc-500 font-mono uppercase text-[10px]">
                          Verification URI
                        </div>
                        <div className="text-zinc-100 font-mono mt-1 truncate">
                          validate.zuup.dev/v/…
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {specimenTab === "pdf" && (
                  <div className="p-5 rounded-xl bg-white text-zinc-950 space-y-4">
                    <div className="flex items-center justify-between border-b border-zinc-200 pb-3">
                      <div>
                        <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
                          Signed Export Preview
                        </div>
                        <div className="text-base font-bold">Zuup Certificate — Verified</div>
                      </div>
                      <FileCheck2 className="w-5 h-5 text-[#FF3D7F]" />
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <span className="text-zinc-500 block">Awarded For</span>
                        <span className="font-semibold">Fellowship &amp; Workshops</span>
                      </div>
                      <div>
                        <span className="text-zinc-500 block">Record Code</span>
                        <span className="font-mono font-semibold">ZUP-79MT-3QQU</span>
                      </div>
                    </div>
                    <div className="pt-2 border-t border-zinc-200 text-[11px] font-mono text-zinc-500">
                      Embedded QR proof · Verifiable offline via PDF metadata
                    </div>
                  </div>
                )}

                {specimenTab === "qr" && (
                  <div className="flex items-center gap-5 p-4 rounded-xl bg-[#050505] border border-white/10">
                    <div className="w-24 h-24 rounded-xl bg-white p-2 flex items-center justify-center shrink-0">
                      <QrCode className="w-full h-full text-zinc-950" />
                    </div>
                    <div className="space-y-1.5 min-w-0">
                      <div className="text-sm font-semibold text-white">
                        Instant Camera &amp; Mobile Resolution
                      </div>
                      <p className="text-xs text-zinc-400 leading-relaxed">
                        Every generated certificate encodes a dedicated{" "}
                        <code className="font-mono text-[#ff8ab3]">/v/ZUP-XXXX-XXXX</code> QR route
                        for zero-login public verification.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: VISUAL STUDIO & HIGH-VOLUME BATCH PIPELINE */}
        <section id="studio" className="py-20 border-t border-white/10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-5 space-y-6">
              <div className="text-xs font-mono uppercase tracking-widest text-[#FF3D7F]">
                Mailmerge Studio
              </div>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-white leading-tight">
                Design once, mint hundreds of certificates in one run.
              </h2>
              <p className="text-zinc-400 text-base leading-relaxed">
                Drop any template PNG or JPEG, bind CSV columns or numbered rosters onto the canvas,
                and export chunked PDFs without freezing the browser or hitting API rate caps.
              </p>

              <div className="space-y-4 pt-2">
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-[#FF3D7F]/12 border border-[#FF3D7F]/30 flex items-center justify-center shrink-0 mt-0.5">
                    <MousePointer2 className="w-4 h-4 text-[#FF3D7F]" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-white">
                      Coordinate Canvas &amp; QR Placement
                    </div>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      Drag recipient names, dates, certificate IDs, and QR codes with live text box
                      alignment.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-[#FF3D7F]/12 border border-[#FF3D7F]/30 flex items-center justify-center shrink-0 mt-0.5">
                    <FileSpreadsheet className="w-4 h-4 text-[#FF3D7F]" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-white">
                      Chunked Inserts &amp; ZIP Multi-PDF Export
                    </div>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      Inserts 100 ledger records per call, deduplicates template image bytes inside
                      jsPDF, and splits huge runs into a clean ZIP bundle.
                    </p>
                  </div>
                </div>
              </div>

              <div className="pt-2">
                <Link
                  to="/admin"
                  className="zuup-btn inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-white text-black font-semibold text-sm hover:bg-zinc-200"
                >
                  Launch Issuer Studio <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="rounded-2xl border border-white/12 bg-[#0b0b0f] overflow-hidden shadow-2xl">
                <div className="h-10 px-4 border-b border-white/10 bg-[#121218] flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-zinc-700" />
                    <span className="w-2.5 h-2.5 rounded-full bg-zinc-700" />
                    <span className="w-2.5 h-2.5 rounded-full bg-zinc-700" />
                    <span className="ml-2 text-xs font-mono text-zinc-400">
                      Mailmerge Studio — Batch Mode
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-[#FF3D7F]">
                    100 rows / chunk · ZIP ready
                  </span>
                </div>

                <div className="p-6 sm:p-8 bg-[#050505] space-y-6">
                  <div className="rounded-xl bg-white text-zinc-950 p-6 sm:p-8 relative overflow-hidden border border-white/20">
                    <div className="absolute inset-x-0 top-0 h-2 bg-[#FF3D7F]" />
                    <div className="text-center space-y-2 mb-6">
                      <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-zinc-400">
                        Zuup Ecosystem
                      </div>
                      <div className="text-xl sm:text-2xl font-bold tracking-tight">
                        Certificate of Achievement
                      </div>
                    </div>

                    <div className="my-6 flex justify-center">
                      <div className="relative border-2 border-dashed border-[#FF3D7F] bg-[#FF3D7F]/5 px-6 py-2 rounded-md">
                        <span className="font-mono text-sm sm:text-base font-bold text-[#FF3D7F]">
                          {"{full_name}"}
                        </span>
                        <span className="absolute -top-6 right-0 bg-[#050505] text-white text-[10px] font-mono px-2 py-0.5 rounded border border-white/15">
                          Inter · Center
                        </span>
                      </div>
                    </div>

                    <div className="flex items-end justify-between pt-4 border-t border-zinc-200 text-xs">
                      <div className="font-mono text-zinc-500">ZUP-XXXX-XXXX</div>
                      <div className="w-11 h-11 rounded border border-[#FF3D7F]/50 bg-[#FF3D7F]/10 flex items-center justify-center">
                        <QrCode className="w-6 h-6 text-[#FF3D7F]" />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono">
                    <div className="p-3 rounded-lg bg-[#0b0b0f] border border-white/10 flex items-center justify-between">
                      <span className="text-zinc-400">full_name</span>
                      <span className="text-[#ff8ab3]">→ {"{Name}"}</span>
                    </div>
                    <div className="p-3 rounded-lg bg-[#0b0b0f] border border-white/10 flex items-center justify-between">
                      <span className="text-zinc-400">email</span>
                      <span className="text-zinc-200">→ {"{Email}"}</span>
                    </div>
                    <div className="p-3 rounded-lg bg-[#0b0b0f] border border-white/10 flex items-center justify-between">
                      <span className="text-zinc-400">verify_url</span>
                      <span className="text-emerald-400">→ QR Seal</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 3: ASYMMETRIC ARCHITECTURE & PROTOCOL FLOW */}
        <section id="features" className="py-20 border-t border-white/10">
          <div className="mb-12 flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <div className="text-xs font-mono uppercase tracking-widest text-[#FF3D7F] mb-2">
                Architecture
              </div>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
                Built for cohorts, hackathons, and fellowships.
              </h2>
            </div>
            <p className="text-zinc-400 text-sm max-w-md">
              Server-verified Zuup SSO administration paired with fast public edge verification.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 mb-12">
            <div className="lg:col-span-7 p-7 rounded-2xl border border-white/10 bg-[#0b0b0f] zuup-card-hover flex flex-col justify-between gap-6">
              <div className="space-y-3">
                <div className="w-10 h-10 rounded-xl bg-[#FF3D7F]/12 border border-[#FF3D7F]/30 flex items-center justify-center">
                  <Layers className="w-5 h-5 text-[#FF3D7F]" />
                </div>
                <h3 className="text-xl font-semibold text-white">
                  Public Ledger &amp; Tamper-Evident PDFs
                </h3>
                <p className="text-sm text-zinc-400 leading-relaxed max-w-xl">
                  Every certificate minted through Quick Issue or Mailmerge Studio receives a
                  cryptographically random <code className="font-mono text-zinc-200">ZUP-*</code>{" "}
                  code resolved at <code className="font-mono text-zinc-200">/v/CODE</code> with
                  one-click A5 PDF export.
                </p>
              </div>
              <div className="flex flex-wrap gap-2 text-xs font-mono">
                <span className="px-2.5 py-1 rounded bg-[#050505] border border-white/10 text-zinc-300">
                  Supabase RLS Public Read
                </span>
                <span className="px-2.5 py-1 rounded bg-[#050505] border border-white/10 text-zinc-300">
                  100-Row Chunked Inserts
                </span>
                <span className="px-2.5 py-1 rounded bg-[#050505] border border-white/10 text-zinc-300">
                  Deduplicated PDF Assets
                </span>
              </div>
            </div>

            <div className="lg:col-span-5 p-7 rounded-2xl border border-white/10 bg-[#0b0b0f] zuup-card-hover flex flex-col justify-between gap-6">
              <div className="space-y-3">
                <div className="w-10 h-10 rounded-xl bg-[#FF3D7F]/12 border border-[#FF3D7F]/30 flex items-center justify-center">
                  <Lock className="w-5 h-5 text-[#FF3D7F]" />
                </div>
                <h3 className="text-xl font-semibold text-white">Zuup SSO &amp; Admin RBAC</h3>
                <p className="text-sm text-zinc-400 leading-relaxed">
                  Issuance and revocation routes verify your{" "}
                  <code className="font-mono text-zinc-200">auth.zuup.dev</code> administrator
                  session and PostgreSQL <code className="font-mono text-zinc-200">is_admin()</code>{" "}
                  policy before writing.
                </p>
              </div>
              <Link
                to="/admin"
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#FF3D7F] hover:text-[#ff6a9d]"
              >
                Sign in to Issuer Console <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          {/* 3-step sequence (numbered markers encode real sequence) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="p-6 rounded-2xl border border-white/10 bg-[#08080b] space-y-2">
              <div className="font-mono text-xs text-[#FF3D7F]">01</div>
              <h3 className="text-base font-semibold text-white">Upload Roster or Count</h3>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Import CSV rows, paste lines, or generate numbered certificates in bulk without
                artificial batch ceilings.
              </p>
            </div>
            <div className="p-6 rounded-2xl border border-white/10 bg-[#08080b] space-y-2">
              <div className="font-mono text-xs text-[#FF3D7F]">02</div>
              <h3 className="text-base font-semibold text-white">Mint Codes &amp; Export ZIP</h3>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Chunked Supabase writes register every record while Studio renders clean PDFs or a
                multi-part ZIP archive.
              </p>
            </div>
            <div className="p-6 rounded-2xl border border-white/10 bg-[#08080b] space-y-2">
              <div className="font-mono text-xs text-[#FF3D7F]">03</div>
              <h3 className="text-base font-semibold text-white">Verify Anywhere</h3>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Recipients share their live <code className="font-mono text-zinc-200">/v/CODE</code>{" "}
                URL or QR code for instant authenticity confirmation.
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
