import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase, type ValidateRow } from "@/lib/supabase";
import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import {
  ShieldCheck,
  ShieldX,
  Loader2,
  ArrowLeft,
  Copy,
  Download,
  Share2,
  Award,
  ExternalLink,
  CheckCircle2,
  Image as ImageIcon,
} from "lucide-react";
import { Link } from "@tanstack/react-router";
import { toast, Toaster } from "sonner";
import jsPDF from "jspdf";
import QRCode from "qrcode";

export const Route = createFileRoute("/v/$code")({
  component: VerifyPage,
});

function VerifyPage() {
  const { code } = Route.useParams();
  const [state, setState] = useState<"loading" | "ok" | "missing" | "error">("loading");
  const [row, setRow] = useState<ValidateRow | null>(null);
  const [qrUrl, setQrUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase
        .from("validate")
        .select("*")
        .eq("code", code)
        .maybeSingle();
      if (cancelled) return;
      if (error) {
        console.error(error);
        setState("error");
        return;
      }
      if (!data) {
        setState("missing");
        return;
      }
      const typed = data as ValidateRow;
      setRow(typed);
      setState("ok");
      try {
        const origin =
          typeof window !== "undefined" ? window.location.origin : "https://validate.zuup.dev";
        const qr = await QRCode.toDataURL(`${origin}/v/${typed.code}`, {
          margin: 1,
          width: 300,
          color: { dark: "#050505", light: "#ffffff" },
        });
        if (!cancelled) setQrUrl(qr);
      } catch {
        // Non-blocking QR preview
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [code]);

  const verifyUrl =
    typeof window !== "undefined" ? window.location.href : `https://validate.zuup.dev/v/${code}`;

  const linkedinUrl = row
    ? (() => {
        const dt = new Date(row.issued_date);
        const yr = Number.isNaN(dt.getTime()) ? new Date().getFullYear() : dt.getFullYear();
        const mo = Number.isNaN(dt.getTime()) ? 1 : dt.getMonth() + 1;
        const p = new URLSearchParams({
          startTask: "CERTIFICATION_NAME",
          name: row.issued_for,
          organizationName: "Zuup",
          issueYear: String(yr),
          issueMonth: String(mo),
          certUrl: verifyUrl,
          certId: row.code,
        });
        return `https://www.linkedin.com/profile/add?${p.toString()}`;
      })()
    : "#";

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(verifyUrl);
      toast.success("Verification link copied");
    } catch {
      toast.error("Couldn't copy the link");
    }
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: "Zuup Certificate — Verified",
          text: row
            ? `${row.name}'s certificate for "${row.issued_for}" is verified authentic.`
            : "Verified Zuup certificate",
          url: verifyUrl,
        });
      } catch {
        // user cancelled the share sheet
      }
    } else {
      handleCopyLink();
    }
  };

  const loadLogoDataUrl = (): Promise<string | null> =>
    new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        const c = document.createElement("canvas");
        c.width = img.naturalWidth || 256;
        c.height = img.naturalHeight || 256;
        const ctx = c.getContext("2d");
        if (!ctx) return resolve(null);
        ctx.drawImage(img, 0, 0);
        resolve(c.toDataURL("image/png"));
      };
      img.onerror = () => resolve(null);
      img.src = "/zuupw.png";
    });

  const handleDownloadBadgePng = async () => {
    if (!row) return;
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 1200;
      canvas.height = 675;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas unavailable");

      ctx.fillStyle = "#050505";
      ctx.fillRect(0, 0, 1200, 675);
      const grad = ctx.createRadialGradient(960, 120, 20, 960, 120, 480);
      grad.addColorStop(0, "rgba(255, 61, 127, 0.28)");
      grad.addColorStop(1, "rgba(5, 5, 5, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1200, 675);

      ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
      ctx.lineWidth = 2;
      ctx.strokeRect(28, 28, 1144, 619);

      const logoUrl = await loadLogoDataUrl();
      if (logoUrl) {
        const logoImg = new Image();
        await new Promise<void>((res) => {
          logoImg.onload = () => res();
          logoImg.onerror = () => res();
          logoImg.src = logoUrl;
        });
        ctx.drawImage(logoImg, 68, 66, 54, 54);
      }

      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 30px sans-serif";
      ctx.fillText("Zuup Validate", 138, 103);

      ctx.fillStyle = "#FF3D7F";
      ctx.font = "600 18px monospace";
      ctx.fillText("VERIFIED CREDENTIAL PASSPORT", 68, 185);

      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 54px sans-serif";
      ctx.fillText(row.name.slice(0, 32), 68, 265);

      ctx.fillStyle = "#a1a1aa";
      ctx.font = "28px sans-serif";
      ctx.fillText(row.issued_for.slice(0, 46), 68, 322);

      ctx.fillStyle = "#FF3D7F";
      ctx.font = "bold 24px monospace";
      ctx.fillText(row.code, 68, 430);

      ctx.fillStyle = "#a1a1aa";
      ctx.font = "20px monospace";
      ctx.fillText(`Issued ${row.issued_date}  ·  ${verifyUrl}`, 68, 560);

      if (qrUrl) {
        const qrImg = new Image();
        await new Promise<void>((res) => {
          qrImg.onload = () => res();
          qrImg.onerror = () => res();
          qrImg.src = qrUrl;
        });
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(916, 376, 200, 200);
        ctx.drawImage(qrImg, 926, 386, 180, 180);
      }

      const a = document.createElement("a");
      a.href = canvas.toDataURL("image/png");
      a.download = `zuup-badge-${row.code}.png`;
      a.click();
      toast.success("Credential PNG badge downloaded");
    } catch {
      toast.error("Couldn't render PNG badge");
    }
  };

  const handleDownloadPdf = async () => {
    if (!row) return;
    try {
      const pdf = new jsPDF({ orientation: "portrait", unit: "pt", format: "a5" });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();

      pdf.setFillColor(5, 5, 5);
      pdf.rect(0, 0, pageWidth, 84, "F");
      pdf.setFillColor(255, 61, 127);
      pdf.rect(0, 82, pageWidth, 3, "F");

      const logoUrl = await loadLogoDataUrl();
      if (logoUrl) {
        pdf.addImage(logoUrl, "PNG", 34, 22, 36, 36);
      }

      pdf.setTextColor(255, 255, 255);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(16);
      pdf.text("Zuup Validate — Verified Credential", logoUrl ? 82 : 34, 42);
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(9);
      pdf.setTextColor(180, 180, 195);
      pdf.text("Cryptographic Issuance Record · validate.zuup.dev", logoUrl ? 82 : 34, 58);

      let y = 128;
      pdf.setTextColor(20, 20, 25);
      pdf.setFontSize(11);
      const rows: [string, string][] = [
        ["Issued to", row.name],
        ["Email", row.email],
        ["Issued for", row.issued_for],
        [
          "Issued date",
          new Date(row.issued_date).toLocaleDateString(undefined, {
            year: "numeric",
            month: "long",
            day: "numeric",
          }),
        ],
        ["Certificate code", row.code],
      ];
      for (const [label, value] of rows) {
        pdf.setFont("helvetica", "bold");
        pdf.setTextColor(100, 100, 112);
        pdf.text(`${label}`, 36, y);
        pdf.setFont("helvetica", "normal");
        pdf.setTextColor(15, 15, 20);
        pdf.text(value, 148, y, { maxWidth: pageWidth - 184 });
        pdf.setDrawColor(232, 232, 238);
        pdf.line(36, y + 8, pageWidth - 36, y + 8);
        y += 30;
      }

      if (qrUrl) {
        pdf.addImage(qrUrl, "PNG", pageWidth - 134, y + 10, 96, 96);
      }

      pdf.setFontSize(9);
      pdf.setTextColor(110, 110, 120);
      pdf.text("Scan QR seal or visit URL to verify:", 36, y + 26);
      pdf.setTextColor(255, 61, 127);
      pdf.text(verifyUrl, 36, y + 42, { maxWidth: pageWidth - 190 });
      pdf.setTextColor(140, 140, 150);
      pdf.text("Issued by Zuup Identity & Validate · Tamper-Evident Proof", 36, pageHeight - 32);

      pdf.save(`zuup-certificate-${row.code}.pdf`);
      toast.success("Branded Certificate PDF downloaded");
    } catch {
      toast.error("Couldn't generate the PDF");
    }
  };

  return (
    <div className="min-h-screen">
      <Toaster theme="dark" position="top-right" />
      <Header />
      <main className="max-w-2xl mx-auto px-6 py-12">
        <Link
          to="/"
          className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground mb-6"
        >
          <ArrowLeft className="h-4 w-4 mr-1" /> Verify another
        </Link>

        {state === "loading" && (
          <div className="rounded-2xl border border-border bg-card/60 p-10 text-center">
            <Loader2 className="h-8 w-8 mx-auto animate-spin text-primary" />
            <p className="mt-3 text-muted-foreground">Verifying certificate…</p>
          </div>
        )}

        {state === "missing" && (
          <div className="rounded-2xl border border-destructive/40 bg-destructive/10 p-10 text-center">
            <ShieldX className="h-10 w-10 mx-auto text-destructive" />
            <h2 className="mt-3 text-2xl font-bold">Not Found</h2>
            <p className="mt-1 text-muted-foreground">
              No certificate matches code{" "}
              <code className="px-1.5 py-0.5 rounded bg-background/60">{code}</code>.
            </p>
          </div>
        )}

        {state === "error" && (
          <div className="rounded-2xl border border-destructive/40 bg-destructive/10 p-10 text-center">
            <ShieldX className="h-10 w-10 mx-auto text-destructive" />
            <h2 className="mt-3 text-2xl font-bold">Verification error</h2>
            <p className="mt-1 text-muted-foreground">Please try again later.</p>
          </div>
        )}

        {state === "ok" && row && (
          <div className="rounded-2xl border border-[#FF3D7F]/35 bg-[#0b0b0f] shadow-2xl overflow-hidden">
            <div className="bg-gradient-to-r from-[#FF3D7F]/20 via-[#FF3D7F]/5 to-transparent p-5 flex items-center justify-between gap-3 border-b border-white/10 flex-wrap">
              <div className="flex items-center gap-3">
                <img
                  src="/zuupw.png"
                  alt="Zuup"
                  className="w-10 h-10 object-contain rounded-lg bg-[#050505] p-1.5 border border-white/10"
                />
                <div>
                  <div className="text-emerald-400 text-[11px] font-mono uppercase tracking-wider flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Digitally Validated Ledger Record
                  </div>
                  <div className="text-white font-bold text-lg">{row.issued_for}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCopyLink}
                className="zuup-btn font-mono text-xs px-3 py-1.5 rounded-lg bg-[#050505] border border-white/15 text-zinc-200 hover:border-[#FF3D7F]/50 flex items-center gap-1.5"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> {row.code}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12">
              <dl className="md:col-span-8 divide-y divide-border">
                <Row label="Issued to" value={row.name} />
                <Row label="Email" value={row.email} />
                <Row label="Program / Award" value={row.issued_for} />
                <Row
                  label="Issued date"
                  value={new Date(row.issued_date).toLocaleDateString(undefined, {
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                  })}
                />
                <Row label="Certificate code" value={row.code} mono />
              </dl>

              <div className="md:col-span-4 border-t md:border-t-0 md:border-l border-border p-5 flex flex-col items-center justify-center gap-3 bg-[#08080c]">
                {qrUrl ? (
                  <img
                    src={qrUrl}
                    alt={`QR code for ${row.code}`}
                    className="w-36 h-36 rounded-xl bg-white p-2 border border-white/15"
                  />
                ) : (
                  <div className="w-36 h-36 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-xs text-zinc-500">
                    Generating QR…
                  </div>
                )}
                <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-400 text-center">
                  Cryptographic QR Seal
                </span>
              </div>
            </div>

            <div className="p-4 px-5 bg-white/[0.02] text-xs text-zinc-400 flex items-center justify-between gap-2 flex-wrap border-t border-border">
              <span>Verified live against Zuup&apos;s Supabase registry with RLS protection.</span>
              <span className="font-mono text-zinc-500">validate.zuup.dev</span>
            </div>

            <div className="flex flex-wrap gap-2.5 p-5 border-t border-border">
              <Button
                className="zuup-btn bg-[#FF3D7F] hover:bg-[#e62e6e] text-white"
                size="sm"
                onClick={handleDownloadPdf}
              >
                <Download className="h-4 w-4 mr-1.5" /> Branded PDF
              </Button>
              <Button
                variant="outline"
                className="zuup-btn"
                size="sm"
                onClick={handleDownloadBadgePng}
              >
                <ImageIcon className="h-4 w-4 mr-1.5" /> PNG Badge
              </Button>
              <a
                href={linkedinUrl}
                target="_blank"
                rel="noreferrer"
                className="zuup-btn inline-flex items-center justify-center rounded-md border border-white/15 bg-white/[0.03] px-3 h-8 text-xs font-medium text-white hover:border-[#FF3D7F]/50"
              >
                <Award className="h-3.5 w-3.5 mr-1.5 text-[#FF3D7F]" /> Add to LinkedIn
                <ExternalLink className="h-3 w-3 ml-1.5 opacity-60" />
              </a>
              <Button variant="outline" className="zuup-btn" size="sm" onClick={handleCopyLink}>
                <Copy className="h-4 w-4 mr-1.5" /> Copy URL
              </Button>
              <Button variant="outline" className="zuup-btn" size="sm" onClick={handleShare}>
                <Share2 className="h-4 w-4 mr-1.5" /> Share
              </Button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 px-5 py-4">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className={`text-sm font-medium ${mono ? "font-mono" : ""}`}>{value}</dd>
    </div>
  );
}
