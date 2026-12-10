import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import Papa from "papaparse";
import QRCode from "qrcode";
import JSZip from "jszip";
import { supabase, ADMIN_EMAIL, type ValidateRow } from "@/lib/supabase";
import { buildIssuedCsv, insertValidateBatches, type CertSeedRow } from "@/lib/batchCerts";
import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Upload,
  Copy,
  Download,
  LogOut,
  Plus,
  Trash2,
  RefreshCw,
  Layers,
  Search,
  FileSpreadsheet,
  ExternalLink,
  Pencil,
  X,
} from "lucide-react";
import { toast, Toaster } from "sonner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MailmergeStudio } from "@/components/MailmergeStudio";

export const Route = createFileRoute("/admin")({
  component: AdminPage,
});

type GeneratedItem = {
  code: string;
  name: string;
  email: string;
  issued_for: string;
  issued_date: string;
  qrDataUrl?: string;
  verifyUrl: string;
};

const STAFF_ROLES = new Set(["owner", "superadmin", "admin", "developer", "support", "assistant"]);

function AdminPage() {
  const navigate = useNavigate();
  const [authed, setAuthed] = useState<"loading" | "yes" | "no">("loading");
  const [staffRole, setStaffRole] = useState("admin");
  const [staffEmail, setStaffEmail] = useState("");
  const [issuedFor, setIssuedFor] = useState("Certificate of Completion");
  const [issuedDate, setIssuedDate] = useState(new Date().toISOString().slice(0, 10));
  const [items, setItems] = useState<GeneratedItem[]>([]);

  // Recent ledger pagination, selection, edit & search
  const [recent, setRecent] = useState<ValidateRow[]>([]);
  const [totalLedger, setTotalLedger] = useState(0);
  const [ledgerPage, setLedgerPage] = useState(0);
  const [ledgerQuery, setLedgerQuery] = useState("");
  const [selectedCodes, setSelectedCodes] = useState<string[]>([]);
  const [editingRow, setEditingRow] = useState<ValidateRow | null>(null);
  const pageSize = 50;

  const [busy, setBusy] = useState(false);
  const [progressText, setProgressText] = useState<string | null>(null);

  // Single + Multi-line roster + Bulk quantity
  const [manualName, setManualName] = useState("");
  const [manualEmail, setManualEmail] = useState("");
  const [bulkLines, setBulkLines] = useState("");
  const [bulkQty, setBulkQty] = useState(50);
  const [bulkPrefix, setBulkPrefix] = useState("Cohort Member");
  const [bulkDefaultEmail, setBulkDefaultEmail] = useState("recipient@zuup.dev");

  const [activeTab, setActiveTab] = useState("quick");
  const fileRef = useRef<HTMLInputElement>(null);

  const loadRecent = useCallback(
    async (page = ledgerPage, search = ledgerQuery) => {
      const from = page * pageSize;
      const to = from + pageSize - 1;
      let q = supabase
        .from("validate")
        .select("*", { count: "exact" })
        .order("created_at", { ascending: false })
        .range(from, to);

      const trimmed = search.trim();
      if (trimmed) {
        const safe = trimmed.replace(/,/g, "");
        q = q.or(`code.ilike.%${safe}%,name.ilike.%${safe}%,email.ilike.%${safe}%`);
      }

      const { data, count, error } = await q;
      if (error) {
        toast.error(error.message);
        return;
      }
      if (data) setRecent(data as ValidateRow[]);
      if (typeof count === "number") setTotalLedger(count);
    },
    [ledgerPage, ledgerQuery],
  );

  useEffect(() => {
    const check = async () => {
      const { data } = await supabase.auth.getSession();
      const email = data.session?.user.email;
      if (!email) {
        navigate({ to: "/login" });
        return;
      }
      const appRole = String(data.session?.user.app_metadata?.role || "member").toLowerCase();
      const isOwnerEmail = email.toLowerCase() === ADMIN_EMAIL.toLowerCase();
      const { data: rpcAdmin } = await supabase.rpc("is_admin");
      if (!isOwnerEmail && rpcAdmin !== true && !STAFF_ROLES.has(appRole)) {
        setAuthed("no");
        return;
      }
      setStaffRole(isOwnerEmail ? "owner" : appRole);
      setStaffEmail(email);
      setAuthed("yes");
      loadRecent(0, "");
    };
    check();
  }, [navigate, loadRecent]);

  const signOut = async () => {
    await supabase.auth.signOut();
    navigate({ to: "/login" });
  };

  const generateForRows = async (rows: { name: string; email: string }[]) => {
    if (!rows.length) return;
    setBusy(true);
    setProgressText(`Minting ${rows.length} certificate${rows.length > 1 ? "s" : ""}…`);

    try {
      const seedRows: CertSeedRow[] = rows.map((r) => ({
        name: r.name.trim(),
        email: r.email.trim() || "not-provided@zuup.dev",
        issued_for: issuedFor,
        issued_date: issuedDate,
      }));

      const { minted, error } = await insertValidateBatches(
        seedRows,
        window.location.origin,
        (done, total, stage) => setProgressText(`${stage} (${done}/${total})`),
        100,
      );

      if (error) {
        toast.error(error);
      }

      if (minted.length > 0) {
        // Generate QR previews only for first 40 cards in UI to keep browser instant even on 2,000-cert runs
        const previewCount = Math.min(minted.length, 40);
        const qrPreviews = await Promise.all(
          minted.slice(0, previewCount).map((m) =>
            QRCode.toDataURL(m.verifyUrl, {
              margin: 1,
              width: 280,
              color: { dark: "#050505", light: "#ffffff" },
            }),
          ),
        );
        const newItems: GeneratedItem[] = minted.map((m, idx) => ({
          code: m.code,
          name: m.name,
          email: m.email,
          issued_for: m.issued_for,
          issued_date: m.issued_date,
          verifyUrl: m.verifyUrl,
          qrDataUrl: idx < previewCount ? qrPreviews[idx] : undefined,
        }));
        setItems((prev) => [...newItems, ...prev]);
        toast.success(`Minted ${minted.length} certificate${minted.length > 1 ? "s" : ""}!`);
        await loadRecent(0, ledgerQuery);
        setLedgerPage(0);
      }
    } finally {
      setBusy(false);
      setProgressText(null);
    }
  };

  const handleCsv = (file: File) => {
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (res) => {
        const rows = res.data
          .map((r) => {
            const lower: Record<string, string> = {};
            Object.entries(r).forEach(
              ([k, v]) => (lower[k.trim().toLowerCase()] = String(v ?? "").trim()),
            );
            const name =
              lower.name ||
              lower["full name"] ||
              lower.full_name ||
              lower.participant ||
              lower.student ||
              "";
            const email = lower.email || lower["email address"] || lower.mail || "";
            return { name, email };
          })
          .filter((r) => r.name);

        if (!rows.length) {
          toast.error("No valid rows found. CSV needs at least a 'name' column.");
          return;
        }
        generateForRows(rows);
      },
      error: (e) => toast.error(e.message),
    });
  };

  const addManual = () => {
    if (!manualName.trim()) {
      toast.error("Name is required");
      return;
    }
    generateForRows([{ name: manualName.trim(), email: manualEmail.trim() }]);
    setManualName("");
    setManualEmail("");
  };

  const addPastedRoster = () => {
    const lines = bulkLines
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (!lines.length) {
      toast.error("Paste at least one line (Name or Name, Email)");
      return;
    }
    const rows = lines.map((line) => {
      const parts = line.split(/[,\t|]/).map((p) => p.trim());
      return {
        name: parts[0] || "Recipient",
        email: parts[1] || "",
      };
    });
    generateForRows(rows);
    setBulkLines("");
  };

  const generateQuantityBatch = () => {
    const count = Math.min(Math.max(1, Number(bulkQty) || 1), 2500);
    const prefix = bulkPrefix.trim() || "Certificate";
    const rows = Array.from({ length: count }, (_, idx) => ({
      name: `${prefix} #${idx + 1}`,
      email: bulkDefaultEmail.trim() || "recipient@zuup.dev",
    }));
    generateForRows(rows);
  };

  const exportGeneratedCsv = () => {
    if (!items.length) return;
    const csv = buildIssuedCsv(
      items.map((it) => ({
        code: it.code,
        name: it.name,
        email: it.email,
        issued_for: it.issued_for,
        issued_date: it.issued_date,
        verifyUrl: it.verifyUrl,
      })),
    );
    const blob = new Blob([csv], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `zuup-validate-issued-${items.length}.csv`;
    a.click();
  };

  const exportGeneratedQrZip = async () => {
    if (!items.length) return;
    setBusy(true);
    setProgressText(`Bundling ${items.length} QR codes into ZIP…`);
    try {
      const zip = new JSZip();
      for (let i = 0; i < items.length; i += 25) {
        const chunk = items.slice(i, i + 25);
        const urls = await Promise.all(
          chunk.map((it) =>
            it.qrDataUrl
              ? Promise.resolve(it.qrDataUrl)
              : QRCode.toDataURL(it.verifyUrl, { margin: 1, width: 320 }),
          ),
        );
        for (let j = 0; j < chunk.length; j++) {
          const b64 = urls[j].split(",")[1];
          zip.file(`${chunk[j].code}.png`, b64, { base64: true });
        }
        setProgressText(`Bundling QR ZIP (${Math.min(i + 25, items.length)}/${items.length})…`);
      }
      zip.file(
        "manifest.csv",
        buildIssuedCsv(
          items.map((it) => ({
            code: it.code,
            name: it.name,
            email: it.email,
            issued_for: it.issued_for,
            issued_date: it.issued_date,
            verifyUrl: it.verifyUrl,
          })),
        ),
      );
      const blob = await zip.generateAsync({ type: "blob" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `zuup-qr-pack-${items.length}.zip`;
      a.click();
      toast.success("Downloaded QR + CSV pack");
    } finally {
      setBusy(false);
      setProgressText(null);
    }
  };

  const copy = (t: string) => {
    navigator.clipboard.writeText(t);
    toast.success("Copied");
  };

  const downloadQR = async (item: GeneratedItem) => {
    const url =
      item.qrDataUrl ||
      (await QRCode.toDataURL(item.verifyUrl, {
        margin: 1,
        width: 320,
        color: { dark: "#050505", light: "#ffffff" },
      }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${item.code}.png`;
    a.click();
  };

  const deleteRow = async (code: string) => {
    if (!confirm(`Delete ${code}?`)) return;
    const { error } = await supabase.from("validate").delete().eq("code", code);
    if (error) toast.error(error.message);
    else {
      toast.success("Deleted");
      setSelectedCodes((p) => p.filter((c) => c !== code));
      loadRecent(ledgerPage, ledgerQuery);
      setItems((p) => p.filter((i) => i.code !== code));
    }
  };

  const deleteSelectedRows = async () => {
    if (!selectedCodes.length) return;
    if (!confirm(`Delete ${selectedCodes.length} selected certificate(s)?`)) return;
    const { error } = await supabase.from("validate").delete().in("code", selectedCodes);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(`Deleted ${selectedCodes.length} certificates`);
    setSelectedCodes([]);
    loadRecent(ledgerPage, ledgerQuery);
  };

  const saveEditedRow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRow) return;
    const { error } = await supabase
      .from("validate")
      .update({
        name: editingRow.name.trim(),
        email: editingRow.email.trim(),
        issued_for: editingRow.issued_for.trim(),
        issued_date: editingRow.issued_date,
      })
      .eq("code", editingRow.code);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(`Updated ${editingRow.code}`);
    setEditingRow(null);
    loadRecent(ledgerPage, ledgerQuery);
  };

  const exportLedgerCsv = () => {
    if (!recent.length) return;
    const csv = buildIssuedCsv(
      recent.map((r) => ({
        code: r.code,
        name: r.name,
        email: r.email,
        issued_for: r.issued_for,
        issued_date: r.issued_date,
        verifyUrl: `${window.location.origin}/v/${r.code}`,
      })),
    );
    const blob = new Blob([csv], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `zuup-validate-ledger-page-${ledgerPage + 1}.csv`;
    a.click();
  };

  if (authed === "loading") {
    return (
      <div className="min-h-screen bg-[#050505]">
        <Header />
        <p className="text-center text-zinc-400 py-20 font-mono text-sm">Verifying Zuup SSO…</p>
      </div>
    );
  }
  if (authed === "no") {
    return (
      <div className="min-h-screen bg-[#050505]">
        <Header
          right={
            <Button variant="ghost" onClick={signOut}>
              Sign out
            </Button>
          }
        />
        <main className="max-w-md mx-auto px-6 py-20 text-center">
          <h1 className="text-2xl font-bold">Access denied</h1>
          <p className="text-zinc-400 mt-2">
            You do not have permission to access the admin dashboard.
          </p>
          <Button className="mt-6 bg-[#FF3D7F] hover:bg-[#e62e6e] text-white" onClick={signOut}>
            Sign out
          </Button>
        </main>
      </div>
    );
  }

  if (activeTab === "studio") {
    return <MailmergeStudio onClose={() => setActiveTab("quick")} />;
  }

  return (
    <div className="min-h-screen bg-[#050505] text-white">
      <Toaster theme="dark" position="top-right" />
      <Header
        right={
          <Button variant="ghost" size="sm" onClick={signOut}>
            <LogOut className="h-4 w-4 mr-1" /> Sign out
          </Button>
        }
      />
      <main className="max-w-7xl mx-auto px-6 py-10 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="text-xs font-mono uppercase tracking-widest text-[#FF3D7F] mb-1">
              Issuer Console
            </div>
            <h1 className="text-3xl font-bold tracking-tight">Certificate Operations</h1>
            <p className="text-zinc-400 text-sm mt-1">
              Mint single or bulk certificates in 100-row batches with instant QR + CSV export.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="font-mono text-xs px-3 py-1.5 rounded-lg bg-[#FF3D7F]/12 border border-[#FF3D7F]/35 text-[#ff8ab3] uppercase">
              Role: {staffRole} {staffEmail ? `· ${staffEmail}` : ""}
            </div>
            <div className="font-mono text-xs px-3 py-1.5 rounded-lg bg-[#0b0b0f] border border-white/10 text-zinc-300">
              Total Ledger Records: <strong className="text-white">{totalLedger}</strong>
            </div>
          </div>
        </div>

        {progressText && (
          <div className="rounded-xl border border-[#FF3D7F]/40 bg-[#FF3D7F]/10 px-4 py-3 font-mono text-xs text-[#ff8ab3]">
            {progressText}
          </div>
        )}

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="mb-8 p-1 bg-[#0b0b0f] border border-white/10">
            <TabsTrigger value="studio" className="px-6 rounded-md">
              Mailmerge Studio (Template PDF)
            </TabsTrigger>
            <TabsTrigger value="quick" className="px-6 rounded-md">
              Batch &amp; Quick Issue
            </TabsTrigger>
          </TabsList>

          <TabsContent value="studio" className="mt-0" />

          <TabsContent value="quick" className="space-y-8 mt-0">
            <section className="rounded-2xl border border-white/10 bg-[#0b0b0f] p-6 space-y-4">
              <h2 className="text-base font-semibold">Batch Metadata</h2>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <Label>Issued for</Label>
                  <Input
                    value={issuedFor}
                    onChange={(e) => setIssuedFor(e.target.value)}
                    className="mt-1 bg-[#050505]"
                  />
                </div>
                <div>
                  <Label>Issued date</Label>
                  <Input
                    type="date"
                    value={issuedDate}
                    onChange={(e) => setIssuedDate(e.target.value)}
                    className="mt-1 bg-[#050505]"
                  />
                </div>
              </div>
            </section>

            <section className="grid lg:grid-cols-3 gap-6">
              {/* 1. CSV Import */}
              <div className="rounded-2xl border border-white/10 bg-[#0b0b0f] p-6 space-y-4 flex flex-col justify-between">
                <div className="space-y-3">
                  <h2 className="text-base font-semibold flex items-center gap-2">
                    <Upload className="h-4 w-4 text-[#FF3D7F]" /> CSV Batch Import
                  </h2>
                  <p className="text-xs text-zinc-400 leading-relaxed">
                    Upload any size CSV with a <code className="text-zinc-200">name</code> column
                    (and optional <code className="text-zinc-200">email</code>). Automatically
                    chunked into 100-row writes.
                  </p>
                </div>
                <div>
                  <input
                    ref={fileRef}
                    type="file"
                    accept=".csv,text/csv"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleCsv(f);
                      e.target.value = "";
                    }}
                  />
                  <Button
                    onClick={() => fileRef.current?.click()}
                    disabled={busy}
                    className="w-full bg-[#FF3D7F] hover:bg-[#e62e6e] text-white"
                  >
                    {busy ? "Issuing…" : "Choose CSV File"}
                  </Button>
                </div>
              </div>

              {/* 2. Bulk Quantity Generator */}
              <div className="rounded-2xl border border-white/10 bg-[#0b0b0f] p-6 space-y-3">
                <h2 className="text-base font-semibold flex items-center gap-2">
                  <Layers className="h-4 w-4 text-[#FF3D7F]" /> Generate N Certificates
                </h2>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <Label className="text-xs">Count (1–2500)</Label>
                    <Input
                      type="number"
                      min={1}
                      max={2500}
                      value={bulkQty}
                      onChange={(e) => setBulkQty(Number(e.target.value))}
                      className="mt-1 bg-[#050505]"
                    />
                  </div>
                  <div>
                    <Label className="text-xs">Name Prefix</Label>
                    <Input
                      value={bulkPrefix}
                      onChange={(e) => setBulkPrefix(e.target.value)}
                      className="mt-1 bg-[#050505]"
                    />
                  </div>
                </div>
                <div>
                  <Label className="text-xs">Default Email</Label>
                  <Input
                    value={bulkDefaultEmail}
                    onChange={(e) => setBulkDefaultEmail(e.target.value)}
                    className="mt-1 bg-[#050505]"
                  />
                </div>
                <Button
                  onClick={generateQuantityBatch}
                  disabled={busy}
                  variant="secondary"
                  className="w-full"
                >
                  Mint {bulkQty} Certificates
                </Button>
              </div>

              {/* 3. Single or Multi-line Paste */}
              <div className="rounded-2xl border border-white/10 bg-[#0b0b0f] p-6 space-y-3">
                <h2 className="text-base font-semibold flex items-center gap-2">
                  <Plus className="h-4 w-4 text-[#FF3D7F]" /> Single or Paste Roster
                </h2>
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    placeholder="Full name"
                    value={manualName}
                    onChange={(e) => setManualName(e.target.value)}
                    className="bg-[#050505]"
                  />
                  <Input
                    type="email"
                    placeholder="Email (optional)"
                    value={manualEmail}
                    onChange={(e) => setManualEmail(e.target.value)}
                    className="bg-[#050505]"
                  />
                </div>
                <Button
                  onClick={addManual}
                  disabled={busy}
                  variant="outline"
                  className="w-full border-white/15"
                >
                  Issue Single
                </Button>
                <textarea
                  rows={2}
                  value={bulkLines}
                  onChange={(e) => setBulkLines(e.target.value)}
                  placeholder="Or paste multiple lines:&#10;Aarav Mehta, aarav@zuup.dev&#10;Diya Rao, diya@zuup.dev"
                  className="w-full rounded-lg border border-white/15 bg-[#050505] px-3 py-2 text-xs font-mono placeholder:text-zinc-600"
                />
                <Button onClick={addPastedRoster} disabled={busy} className="w-full">
                  Mint Pasted Lines
                </Button>
              </div>
            </section>

            {items.length > 0 && (
              <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-xl font-semibold">Session Output ({items.length} minted)</h2>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={exportGeneratedCsv}>
                      <FileSpreadsheet className="h-4 w-4 mr-1.5" /> Export CSV
                    </Button>
                    <Button
                      size="sm"
                      className="bg-[#FF3D7F] hover:bg-[#e62e6e] text-white"
                      onClick={exportGeneratedQrZip}
                      disabled={busy}
                    >
                      <Download className="h-4 w-4 mr-1.5" /> Download QR Pack (.zip)
                    </Button>
                  </div>
                </div>
                <div className="grid md:grid-cols-2 gap-4">
                  {items.slice(0, 40).map((it) => (
                    <div
                      key={it.code}
                      className="rounded-2xl border border-white/10 bg-[#0b0b0f] p-5 flex gap-4"
                    >
                      {it.qrDataUrl && (
                        <img
                          src={it.qrDataUrl}
                          alt={it.code}
                          className="h-28 w-28 rounded-lg bg-white p-1 shrink-0"
                        />
                      )}
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="font-semibold truncate">{it.name}</div>
                        <div className="text-xs text-zinc-400 truncate">{it.email}</div>
                        <div className="mt-2 flex items-center gap-1">
                          <code className="text-xs bg-[#050505] border border-white/10 px-2 py-1 rounded font-mono truncate">
                            {it.code}
                          </code>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => copy(it.code)}
                            title="Copy code"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                        <div className="flex flex-wrap gap-2 mt-2">
                          <Button size="sm" variant="outline" onClick={() => downloadQR(it)}>
                            <Download className="h-3.5 w-3.5 mr-1" /> QR
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => copy(it.verifyUrl)}>
                            <Copy className="h-3.5 w-3.5 mr-1" /> Link
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                {items.length > 40 && (
                  <p className="text-xs font-mono text-zinc-400">
                    Showing first 40 cards in preview; all {items.length} records are included in
                    Export CSV and Download QR Pack (.zip).
                  </p>
                )}
              </section>
            )}

            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xl font-semibold">Verification Ledger ({totalLedger} total)</h2>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <Input
                      value={ledgerQuery}
                      onChange={(e) => setLedgerQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          setLedgerPage(0);
                          loadRecent(0, ledgerQuery);
                        }
                      }}
                      placeholder="Search code, name, email…"
                      className="pl-8 h-9 w-60 bg-[#0b0b0f]"
                    />
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setLedgerPage(0);
                      loadRecent(0, ledgerQuery);
                    }}
                  >
                    Search
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={exportLedgerCsv}
                    disabled={recent.length === 0}
                  >
                    <Download className="h-4 w-4 mr-1" /> Export Page CSV
                  </Button>
                  {selectedCodes.length > 0 && (
                    <Button variant="destructive" size="sm" onClick={deleteSelectedRows}>
                      <Trash2 className="h-4 w-4 mr-1" /> Delete ({selectedCodes.length})
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => loadRecent(ledgerPage, ledgerQuery)}
                  >
                    <RefreshCw className="h-4 w-4 mr-1" /> Refresh
                  </Button>
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#0b0b0f] overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-[#121218] text-zinc-400 text-xs uppercase font-mono">
                    <tr>
                      <th className="px-4 py-3 w-8">
                        <input
                          type="checkbox"
                          aria-label="Select all visible rows"
                          checked={
                            recent.length > 0 && recent.every((r) => selectedCodes.includes(r.code))
                          }
                          onChange={(e) => {
                            if (e.target.checked) setSelectedCodes(recent.map((r) => r.code));
                            else setSelectedCodes([]);
                          }}
                        />
                      </th>
                      <th className="text-left px-4 py-3">Code</th>
                      <th className="text-left px-4 py-3">Name</th>
                      <th className="text-left px-4 py-3">Email</th>
                      <th className="text-left px-4 py-3">Issued For</th>
                      <th className="text-left px-4 py-3">Date</th>
                      <th className="text-right px-4 py-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recent.map((r) => (
                      <tr key={r.id} className="border-t border-white/5 hover:bg-white/[0.02]">
                        <td className="px-4 py-2.5">
                          <input
                            type="checkbox"
                            aria-label={`Select ${r.code}`}
                            checked={selectedCodes.includes(r.code)}
                            onChange={(e) => {
                              setSelectedCodes((prev) =>
                                e.target.checked
                                  ? [...prev, r.code]
                                  : prev.filter((c) => c !== r.code),
                              );
                            }}
                          />
                        </td>
                        <td className="px-4 py-2.5 font-mono text-xs text-[#ff8ab3]">{r.code}</td>
                        <td className="px-4 py-2.5">{r.name}</td>
                        <td className="px-4 py-2.5 text-zinc-400">{r.email}</td>
                        <td className="px-4 py-2.5 text-zinc-400">{r.issued_for}</td>
                        <td className="px-4 py-2.5 font-mono text-xs text-zinc-400">
                          {r.issued_date}
                        </td>
                        <td className="px-4 py-2.5 text-right space-x-1 whitespace-nowrap">
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => copy(`${window.location.origin}/v/${r.code}`)}
                            title="Copy verify link"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => setEditingRow({ ...r })}
                            title="Edit certificate"
                          >
                            <Pencil className="h-3.5 w-3.5 text-zinc-300" />
                          </Button>
                          <a
                            href={`/v/${r.code}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center justify-center h-8 w-8 rounded-md hover:bg-white/10 text-zinc-400 hover:text-white"
                            title="Open verification page"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                          <Button size="icon" variant="ghost" onClick={() => deleteRow(r.code)}>
                            <Trash2 className="h-3.5 w-3.5 text-red-400" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                    {recent.length === 0 && (
                      <tr>
                        <td colSpan={7} className="px-4 py-8 text-center text-zinc-500">
                          No matching certificates found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {totalLedger > pageSize && (
                <div className="flex items-center justify-between text-xs font-mono text-zinc-400">
                  <span>
                    Page {ledgerPage + 1} of {Math.ceil(totalLedger / pageSize)}
                  </span>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={ledgerPage === 0}
                      onClick={() => {
                        const p = Math.max(0, ledgerPage - 1);
                        setLedgerPage(p);
                        loadRecent(p, ledgerQuery);
                      }}
                    >
                      Previous
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={(ledgerPage + 1) * pageSize >= totalLedger}
                      onClick={() => {
                        const p = ledgerPage + 1;
                        setLedgerPage(p);
                        loadRecent(p, ledgerQuery);
                      }}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </section>
          </TabsContent>
        </Tabs>

        {editingRow && (
          <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
            <form
              onSubmit={saveEditedRow}
              className="w-full max-w-md rounded-2xl border border-white/15 bg-[#0b0b0f] p-6 space-y-4 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-lg text-white">Edit Certificate Record</h3>
                  <p className="font-mono text-xs text-[#ff8ab3]">{editingRow.code}</p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setEditingRow(null)}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
              <div className="space-y-3">
                <div>
                  <Label className="text-xs text-zinc-300">Recipient Name</Label>
                  <Input
                    value={editingRow.name}
                    onChange={(e) => setEditingRow({ ...editingRow, name: e.target.value })}
                    required
                    className="mt-1 bg-[#050505]"
                  />
                </div>
                <div>
                  <Label className="text-xs text-zinc-300">Recipient Email</Label>
                  <Input
                    value={editingRow.email}
                    onChange={(e) => setEditingRow({ ...editingRow, email: e.target.value })}
                    required
                    className="mt-1 bg-[#050505]"
                  />
                </div>
                <div>
                  <Label className="text-xs text-zinc-300">Issued For</Label>
                  <Input
                    value={editingRow.issued_for}
                    onChange={(e) => setEditingRow({ ...editingRow, issued_for: e.target.value })}
                    required
                    className="mt-1 bg-[#050505]"
                  />
                </div>
                <div>
                  <Label className="text-xs text-zinc-300">Issued Date</Label>
                  <Input
                    type="date"
                    value={editingRow.issued_date}
                    onChange={(e) => setEditingRow({ ...editingRow, issued_date: e.target.value })}
                    required
                    className="mt-1 bg-[#050505]"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setEditingRow(null)}>
                  Cancel
                </Button>
                <Button type="submit" className="bg-[#FF3D7F] hover:bg-[#e62e6e] text-white">
                  Save Changes
                </Button>
              </div>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}
