import React, { useState, useRef, useEffect } from "react";
import Papa from "papaparse";
import { Rnd } from "react-rnd";
import jsPDF from "jspdf";
import JSZip from "jszip";
import QRCode from "qrcode";
import { generateCertificateDesign } from "@/lib/gemini";
import { buildIssuedCsv, insertValidateBatches, type CertSeedRow } from "@/lib/batchCerts";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { toast } from "sonner";
import {
  Upload,
  Download,
  Type,
  QrCode,
  Hash,
  Calendar,
  X,
  Settings,
  Plus,
  Image as ImageIcon,
  ArrowLeft,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Sparkles,
  Wand,
  Layers,
  Undo2,
  Redo2,
  ChevronLeft,
  ChevronRight,
  Copy as CopyIcon,
  AlignHorizontalJustifyCenter,
} from "lucide-react";

type ElementType = "text" | "qr" | "code" | "date" | "csv";
type TextAlign = "left" | "center" | "right";

export type CanvasElement = {
  id: string;
  type: ElementType;
  label: string;
  column?: string;
  x: number;
  y: number;
  width?: number;
  height?: number;
  fontSize: number;
  color: string;
  fontFamily: string;
  textAlign: TextAlign;
};

const DEFAULT_TEXT_WIDTH = 240;

const GOOGLE_FONTS = [
  "Roboto",
  "Open Sans",
  "Lato",
  "Montserrat",
  "Oswald",
  "Source Sans Pro",
  "Raleway",
  "PT Sans",
  "Merriweather",
  "Noto Sans",
  "Nunito",
  "Poppins",
  "Playfair Display",
  "Rubik",
  "Work Sans",
  "Lora",
  "Fira Sans",
  "Quicksand",
  "Inconsolata",
  "PT Serif",
  "Titillium Web",
  "Ubuntu",
  "Libre Franklin",
  "Oxygen",
  "Dosis",
  "Cabin",
  "Anton",
  "Josefin Sans",
  "Dancing Script",
  "Pacifico",
  "Exo 2",
  "Karla",
  "Signika",
  "Bebas Neue",
  "Comfortaa",
  "Caveat",
  "Righteous",
  "Fredoka",
  "Lobster",
  "Abril Fatface",
  "Audiowide",
  "Bangers",
  "Bungee",
  "Cinzel",
  "Cormorant Garamond",
  "EB Garamond",
  "Great Vibes",
  "Lilita One",
  "Orbitron",
  "Permanent Marker",
  "Press Start 2P",
  "Satisfy",
  "Special Elite",
  "Inter",
  "Outfit",
  "Space Grotesk",
  "Syne",
  "Clash Display",
  "Cabinet Grotesk",
].sort();

function fallbackPdfFont(fontFamily: string): "helvetica" | "times" | "courier" {
  const f = fontFamily.toLowerCase();
  if (
    f.includes("serif") ||
    f.includes("garamond") ||
    f.includes("playfair") ||
    f.includes("merriweather") ||
    f.includes("lora") ||
    f.includes("cinzel")
  ) {
    return "times";
  }
  if (f.includes("mono") || f.includes("inconsolata") || f.includes("courier")) {
    return "courier";
  }
  return "helvetica";
}

const loadFontToPdf = async (pdf: jsPDF, fontFamily: string): Promise<string> => {
  try {
    const cssRes = await fetch(
      `https://fonts.googleapis.com/css2?family=${fontFamily.replace(/ /g, "+")}:wght@400;700`,
    );
    const css = await cssRes.text();
    const match = css.match(/url\((https:\/\/[^)]+\.ttf)\)/);
    if (match) {
      const ttfUrl = match[1];
      const ttfRes = await fetch(ttfUrl);
      const arrayBuffer = await ttfRes.arrayBuffer();
      const uint8Array = new Uint8Array(arrayBuffer);
      const chunks: string[] = [];
      for (let i = 0; i < uint8Array.byteLength; i += 8192) {
        chunks.push(String.fromCharCode(...uint8Array.subarray(i, i + 8192)));
      }
      const base64 = btoa(chunks.join(""));
      pdf.addFileToVFS(`${fontFamily}.ttf`, base64);
      pdf.addFont(`${fontFamily}.ttf`, fontFamily, "normal");
      return fontFamily;
    }
  } catch {
    // Fall back safely to standard PDF font
  }
  return fallbackPdfFont(fontFamily);
};

async function normalizeTemplateToDataUrl(
  img: HTMLImageElement,
): Promise<{ dataUrl: string; format: "JPEG" | "PNG"; width: number; height: number }> {
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth || img.width;
  canvas.height = img.naturalHeight || img.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return { dataUrl: img.src, format: "JPEG", width: img.width, height: img.height };
  }
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return {
    dataUrl: canvas.toDataURL("image/jpeg", 0.9),
    format: "JPEG",
    width: canvas.width,
    height: canvas.height,
  };
}

export function MailmergeStudio({ onClose }: { onClose?: () => void }) {
  const [templateUrl, setTemplateUrl] = useState<string | null>(null);
  const [csvData, setCsvData] = useState<Record<string, string>[]>([]);
  const [csvColumns, setCsvColumns] = useState<string[]>([]);

  const [nameColumn, setNameColumn] = useState<string>("");
  const [emailColumn, setEmailColumn] = useState<string>("");
  const [issuedFor, setIssuedFor] = useState("Certificate of Completion");
  const [issuedDate, setIssuedDate] = useState(new Date().toISOString().slice(0, 10));

  const [batchCount, setBatchCount] = useState<number>(25);
  const [batchPrefix, setBatchPrefix] = useState<string>("Recipient");
  const [batchSplit, setBatchSplit] = useState<number>(100);

  const [elements, setElements] = useState<CanvasElement[]>([]);
  const [selectedElementId, setSelectedElementId] = useState<string | null>(null);
  const [previewRowIdx, setPreviewRowIdx] = useState(0);
  const historyRef = useRef<CanvasElement[][]>([]);
  const redoRef = useRef<CanvasElement[][]>([]);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number; stage: string } | null>(
    null,
  );
  const cancelRef = useRef(false);

  const [showAiDialog, setShowAiDialog] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiLogoUrl, setAiLogoUrl] = useState("");
  const [aiLoading, setAiLoading] = useState(false);

  const canvasRef = useRef<HTMLDivElement>(null);
  const templateInputRef = useRef<HTMLInputElement>(null);
  const csvInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const link = document.createElement("link");
    link.href = `https://fonts.googleapis.com/css2?family=${GOOGLE_FONTS.map((f) => f.replace(/ /g, "+")).join("&family=")}&display=swap`;
    link.rel = "stylesheet";
    document.head.appendChild(link);
    return () => {
      document.head.removeChild(link);
    };
  }, []);

  const handleTemplateUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      setTemplateUrl(url);
    }
  };

  const handleCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      Papa.parse(file, {
        header: true,
        skipEmptyLines: true,
        complete: (res) => {
          if (res.data.length > 0) {
            const cols = Object.keys(res.data[0] as object);
            setCsvColumns(cols);
            setCsvData(res.data as Record<string, string>[]);
            setPreviewRowIdx(0);
            toast.success(`Loaded ${res.data.length} rows`);

            const lowerCols = cols.map((c) => c.toLowerCase());
            const nameIdx = lowerCols.findIndex((c) => c.includes("name"));
            if (nameIdx !== -1) setNameColumn(cols[nameIdx]);
            const emailIdx = lowerCols.findIndex((c) => c.includes("email"));
            if (emailIdx !== -1) setEmailColumn(cols[emailIdx]);
          } else {
            toast.error("CSV is empty");
          }
        },
        error: (e) => toast.error(`CSV Error: ${e.message}`),
      });
    }
  };

  const generateNumberedRows = () => {
    const count = Math.min(Math.max(1, Number(batchCount) || 1), 2500);
    const rows = Array.from({ length: count }, (_, idx) => ({
      name: `${batchPrefix.trim() || "Recipient"} #${idx + 1}`,
      email: "batch@zuup.dev",
    }));
    setCsvColumns(["name", "email"]);
    setCsvData(rows);
    setPreviewRowIdx(0);
    setNameColumn("name");
    setEmailColumn("email");
    toast.success(`Prepared ${count} batch rows`);
  };

  const pushHistory = (snapshot: CanvasElement[]) => {
    historyRef.current = [...historyRef.current.slice(-29), snapshot.map((e) => ({ ...e }))];
    redoRef.current = [];
    setCanUndo(historyRef.current.length > 0);
    setCanRedo(false);
  };

  const commitElements = (
    nextOrUpdater: CanvasElement[] | ((prev: CanvasElement[]) => CanvasElement[]),
  ) => {
    setElements((prev) => {
      pushHistory(prev);
      return typeof nextOrUpdater === "function" ? nextOrUpdater(prev) : nextOrUpdater;
    });
  };

  const undo = () => {
    if (!historyRef.current.length) return;
    const previous = historyRef.current[historyRef.current.length - 1];
    historyRef.current = historyRef.current.slice(0, -1);
    setElements((curr) => {
      redoRef.current = [...redoRef.current.slice(-29), curr.map((e) => ({ ...e }))];
      return previous;
    });
    setCanUndo(historyRef.current.length > 0);
    setCanRedo(redoRef.current.length > 0);
  };

  const redo = () => {
    if (!redoRef.current.length) return;
    const next = redoRef.current[redoRef.current.length - 1];
    redoRef.current = redoRef.current.slice(0, -1);
    setElements((curr) => {
      historyRef.current = [...historyRef.current.slice(-29), curr.map((e) => ({ ...e }))];
      return next;
    });
    setCanUndo(historyRef.current.length > 0);
    setCanRedo(redoRef.current.length > 0);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inField = target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z" && !inField) {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (inField || !selectedElementId) return;
      const step = e.shiftKey ? 12 : 2;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        setElements((p) =>
          p.map((el) =>
            el.id === selectedElementId ? { ...el, x: Math.max(0, el.x - step) } : el,
          ),
        );
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        setElements((p) =>
          p.map((el) => (el.id === selectedElementId ? { ...el, x: el.x + step } : el)),
        );
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setElements((p) =>
          p.map((el) =>
            el.id === selectedElementId ? { ...el, y: Math.max(0, el.y - step) } : el,
          ),
        );
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setElements((p) =>
          p.map((el) => (el.id === selectedElementId ? { ...el, y: el.y + step } : el)),
        );
      } else if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        setElements((prev) => {
          historyRef.current = [
            ...historyRef.current.slice(-29),
            prev.map((item) => ({ ...item })),
          ];
          redoRef.current = [];
          setCanUndo(true);
          setCanRedo(false);
          return prev.filter((el) => el.id !== selectedElementId);
        });
        setSelectedElementId(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedElementId]);

  const applyStarterTemplate = (theme: "obsidian" | "editorial" | "minimal") => {
    const c = document.createElement("canvas");
    c.width = 1600;
    c.height = 1131;
    const ctx = c.getContext("2d");
    if (!ctx) return;

    const palette =
      theme === "obsidian"
        ? { bg: "#050505", border: "#FF3D7F", ink: "#FFFFFF", muted: "#A1A1AA", badgeBg: "#121218" }
        : theme === "editorial"
          ? {
              bg: "#F8F7F4",
              border: "#18181B",
              ink: "#09090B",
              muted: "#52525B",
              badgeBg: "#FFFFFF",
            }
          : {
              bg: "#FFFFFF",
              border: "#FF3D7F",
              ink: "#050505",
              muted: "#52525B",
              badgeBg: "#F4F4F5",
            };

    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 6;
    ctx.strokeRect(42, 42, c.width - 84, c.height - 84);
    ctx.strokeStyle = "rgba(161,161,170,0.28)";
    ctx.lineWidth = 2;
    ctx.strokeRect(62, 62, c.width - 124, c.height - 124);

    ctx.fillStyle = "#FF3D7F";
    ctx.font = "bold 28px monospace";
    ctx.fillText("ZUUP CREDENTIAL LEDGER", 110, 150);

    ctx.fillStyle = palette.ink;
    ctx.font = "bold 58px sans-serif";
    ctx.fillText("Certificate of Recognition", 110, 232);

    ctx.fillStyle = palette.muted;
    ctx.font = "28px sans-serif";
    ctx.fillText(
      "This certifies that the credential holder below completed the verified Zuup program.",
      110,
      290,
    );

    ctx.fillStyle = palette.muted;
    ctx.font = "22px monospace";
    ctx.fillText("VERIFY AT VALIDATE.ZUUP.DEV", 110, 1020);

    setTemplateUrl(c.toDataURL("image/png"));
    commitElements([
      {
        id: "starter-name",
        type: nameColumn ? "csv" : "text",
        label: nameColumn ? `{${nameColumn}}` : "{Recipient Name}",
        column: nameColumn || undefined,
        x: 100,
        y: 230,
        width: 520,
        fontSize: 38,
        color: palette.ink,
        fontFamily: "Inter",
        textAlign: "left",
      },
      {
        id: "starter-date",
        type: "date",
        label: "{Date}",
        x: 100,
        y: 360,
        width: 240,
        fontSize: 18,
        color: palette.muted,
        fontFamily: "Inter",
        textAlign: "left",
      },
      {
        id: "starter-code",
        type: "code",
        label: "{Code}",
        x: 100,
        y: 410,
        width: 260,
        fontSize: 16,
        color: "#FF3D7F",
        fontFamily: "Inconsolata",
        textAlign: "left",
      },
      {
        id: "starter-qr",
        type: "qr",
        label: "QR Code",
        x: 680,
        y: 340,
        width: 120,
        height: 120,
        fontSize: 14,
        color: palette.ink,
        fontFamily: "Inter",
        textAlign: "center",
      },
    ]);
    toast.success(`Loaded ${theme} starter template`);
  };

  const addElement = (type: ElementType, label: string, column?: string) => {
    const newEl: CanvasElement = {
      id: Math.random().toString(36).substring(7),
      type,
      label,
      column,
      x: 100,
      y: 100,
      width: type === "qr" ? 150 : DEFAULT_TEXT_WIDTH,
      height: type === "qr" ? 150 : undefined,
      fontSize: 24,
      color: "#000000",
      fontFamily: "Inter",
      textAlign: "center",
    };
    commitElements((prev) => [...prev, newEl]);
    setSelectedElementId(newEl.id);
  };

  const duplicateSelected = () => {
    const el = elements.find((item) => item.id === selectedElementId);
    if (!el) return;
    const copyEl: CanvasElement = {
      ...el,
      id: Math.random().toString(36).substring(7),
      x: el.x + 24,
      y: el.y + 24,
    };
    commitElements((prev) => [...prev, copyEl]);
    setSelectedElementId(copyEl.id);
  };

  const centerSelectedHorizontally = () => {
    const el = elements.find((item) => item.id === selectedElementId);
    const canvasW = canvasRef.current?.clientWidth || 800;
    if (!el) return;
    const w = el.width || (el.type === "qr" ? 150 : DEFAULT_TEXT_WIDTH);
    updateElement(el.id, { x: Math.max(0, Math.round((canvasW - w) / 2)) });
  };

  const resolvePreviewText = (el: CanvasElement) => {
    const row = csvData[previewRowIdx];
    if (!row) return el.label;
    if (el.type === "csv" && el.column) return row[el.column] || el.label;
    if (el.type === "date") return issuedDate;
    if (el.type === "code") return `ZUP-PREV-${String(previewRowIdx + 1).padStart(4, "0")}`;
    return el.label;
  };

  const updateElement = (id: string, updates: Partial<CanvasElement>) => {
    setElements((prev) => prev.map((el) => (el.id === id ? { ...el, ...updates } : el)));
  };

  const removeElement = (id: string) => {
    commitElements((prev) => prev.filter((el) => el.id !== id));
    if (selectedElementId === id) setSelectedElementId(null);
  };

  const generatePDFs = async () => {
    if (!templateUrl) return toast.error("Upload a template image first.");
    if (csvData.length === 0) return toast.error("Upload a CSV file or prepare a batch count.");
    if (!nameColumn) return toast.error("Map the Name column first.");

    cancelRef.current = false;
    setGenerating(true);
    setProgress({ done: 0, total: csvData.length, stage: "Preparing template & database…" });

    try {
      const img = new Image();
      img.src = templateUrl;
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = () => reject(new Error("Failed to read template image"));
      });

      const tpl = await normalizeTemplateToDataUrl(img);
      const canvasRect = canvasRef.current?.getBoundingClientRect();
      const scaleX = canvasRect ? tpl.width / canvasRect.width : 1;
      const scaleY = canvasRect ? tpl.height / canvasRect.height : 1;

      const seedRows: CertSeedRow[] = csvData.map((row) => ({
        name: String(row[nameColumn] || "Recipient").trim(),
        email: emailColumn ? String(row[emailColumn] || "").trim() : "",
        issued_for: issuedFor,
        issued_date: issuedDate,
        extra: row,
      }));

      // 1. Chunked database insert (100 rows per HTTP request, never hits 429 rate limits)
      const { minted, error: dbErr } = await insertValidateBatches(
        seedRows,
        window.location.origin,
        (done, total, stage) => setProgress({ done, total, stage }),
        100,
      );

      if (dbErr) {
        toast.error(dbErr);
        if (minted.length === 0) return;
      }

      // 2. Render PDFs in safe chunks (reusing 'zuup_tpl' alias so template bytes embed only ONCE per PDF)
      const perPdf = batchSplit <= 0 ? minted.length : batchSplit;
      const totalParts = Math.ceil(minted.length / perPdf);
      const zip = totalParts > 1 ? new JSZip() : null;
      const usedFonts = Array.from(
        new Set(elements.filter((e) => e.type !== "qr").map((e) => e.fontFamily)),
      );

      for (let part = 0; part < totalParts; part++) {
        if (cancelRef.current) {
          toast.info("PDF export cancelled (database records already minted were saved).");
          break;
        }
        const sliceStart = part * perPdf;
        const sliceEnd = Math.min(sliceStart + perPdf, minted.length);
        const partRows = minted.slice(sliceStart, sliceEnd);

        const pdf = new jsPDF({
          orientation: tpl.width > tpl.height ? "landscape" : "portrait",
          unit: "px",
          format: [tpl.width, tpl.height],
        });

        const fontMap = new Map<string, string>();
        for (const f of usedFonts) {
          if (f && f !== "Helvetica" && f !== "Times") {
            fontMap.set(f, await loadFontToPdf(pdf, f));
          }
        }

        // Pre-generate QR codes for this part in parallel chunks of 25
        const qrUrls: string[] = new Array(partRows.length);
        const needsQr = elements.some((e) => e.type === "qr");
        if (needsQr) {
          for (let q = 0; q < partRows.length; q += 25) {
            const batch = partRows.slice(q, q + 25);
            const rendered = await Promise.all(
              batch.map((r) => QRCode.toDataURL(r.verifyUrl, { margin: 1, width: 320 })),
            );
            for (let j = 0; j < rendered.length; j++) qrUrls[q + j] = rendered[j];
          }
        }

        for (let i = 0; i < partRows.length; i++) {
          if (cancelRef.current) break;
          const record = partRows[i];
          const rawRow = record.extra || {};

          if (i > 0) {
            pdf.addPage([tpl.width, tpl.height], tpl.width > tpl.height ? "landscape" : "portrait");
          }

          // Pass alias 'zuup_tpl' so jsPDF embeds the template image ONCE per file!
          pdf.addImage(tpl.dataUrl, tpl.format, 0, 0, tpl.width, tpl.height, "zuup_tpl", "FAST");

          elements.forEach((el) => {
            const x = el.x * scaleX;
            const y = el.y * scaleY;

            if (el.type === "qr") {
              const w = (el.width || 100) * scaleX;
              const h = (el.height || 100) * scaleY;
              pdf.addImage(qrUrls[i], "PNG", x, y, w, h, undefined, "FAST");
            } else {
              let text = "";
              if (el.type === "code") text = record.code;
              else if (el.type === "date") text = issuedDate;
              else if (el.type === "csv" && el.column) text = rawRow[el.column] || "";
              else if (el.type === "text") text = el.label || "";

              const resolvedFont = fontMap.get(el.fontFamily) || fallbackPdfFont(el.fontFamily);
              pdf.setTextColor(el.color);
              pdf.setFontSize(el.fontSize * scaleY);
              try {
                pdf.setFont(resolvedFont, "normal");
              } catch {
                pdf.setFont("helvetica", "normal");
              }

              const pad = 8;
              const boxW = ((el.width || DEFAULT_TEXT_WIDTH) - pad) * scaleX;
              const align: TextAlign = el.textAlign || "center";
              let ax = x + (pad / 2) * scaleX;
              const w = (el.width || DEFAULT_TEXT_WIDTH) * scaleX;
              if (align === "center") ax = x + w / 2;
              else if (align === "right") ax = x + w - (pad / 2) * scaleX;

              pdf.text(String(text), ax, y + el.fontSize * scaleY, {
                baseline: "bottom",
                align,
                maxWidth: boxW,
              });
            }
          });

          const globalDone = sliceStart + i + 1;
          if (i % 10 === 0 || globalDone === minted.length) {
            setProgress({
              done: globalDone,
              total: minted.length,
              stage:
                totalParts > 1
                  ? `Rendering PDF part ${part + 1}/${totalParts} (${globalDone}/${minted.length})…`
                  : `Rendering certificate ${globalDone}/${minted.length}…`,
            });
            await new Promise((r) => setTimeout(r, 0));
          }
        }

        if (zip) {
          const buf = pdf.output("arraybuffer");
          const partName = `certificates-part-${String(part + 1).padStart(2, "0")}.pdf`;
          zip.file(partName, buf);
        } else if (!cancelRef.current) {
          pdf.save("certificates.pdf");
        }
      }

      if (zip && !cancelRef.current) {
        setProgress({
          done: minted.length,
          total: minted.length,
          stage: "Packing ZIP bundle & CSV manifest…",
        });
        zip.file("certificates-manifest.csv", buildIssuedCsv(minted));
        const zipBlob = await zip.generateAsync({ type: "blob" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(zipBlob);
        a.download = `zuup-certificates-${minted.length}.zip`;
        a.click();
      }

      if (!cancelRef.current) {
        toast.success(
          `Generated ${minted.length} certificates${totalParts > 1 ? ` across ${totalParts} PDFs in ZIP` : ""}!`,
        );
      }
    } catch (e) {
      console.error(e);
      toast.error(e instanceof Error ? e.message : "An error occurred during generation.");
    } finally {
      setGenerating(false);
      setProgress(null);
    }
  };

  const handleAiGenerate = async () => {
    if (!aiPrompt.trim()) return toast.error("Enter a prompt describing your certificate design");
    setAiLoading(true);
    try {
      const aiElements = await generateCertificateDesign(aiPrompt, aiLogoUrl || null, csvColumns);
      setElements(aiElements);
      setShowAiDialog(false);
      setAiPrompt("");
      setAiLogoUrl("");
      toast.success(`AI generated ${aiElements.length} elements`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "AI generation failed");
    } finally {
      setAiLoading(false);
    }
  };

  const selectedElement = elements.find((e) => e.id === selectedElementId);

  return (
    <div className="fixed inset-0 z-[100] bg-[#050505] flex flex-col w-screen h-screen overflow-hidden text-white">
      {/* Top Bar */}
      <div className="h-16 border-b border-white/10 bg-[#0b0b0f]/90 backdrop-blur flex items-center justify-between px-6 shrink-0 gap-4">
        <div className="flex items-center gap-4">
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="text-zinc-400 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4 mr-2" /> Exit Studio
          </Button>
          <div className="h-6 w-px bg-white/10" />
          <h2 className="font-bold text-base tracking-tight">Mailmerge Studio</h2>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="flex items-center gap-1 border border-white/10 bg-[#050505] rounded-lg p-0.5">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={undo}
              disabled={!canUndo}
              title="Undo (Ctrl+Z)"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={redo}
              disabled={!canRedo}
              title="Redo (Ctrl+Shift+Z)"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </Button>
          </div>
          {csvData.length > 0 && (
            <div className="flex items-center gap-1 border border-white/10 bg-[#050505] rounded-lg px-2 py-1 text-xs font-mono text-zinc-300">
              <button
                type="button"
                aria-label="Previous preview row"
                onClick={() => setPreviewRowIdx((i) => Math.max(0, i - 1))}
                className="p-0.5 hover:text-white disabled:opacity-30"
                disabled={previewRowIdx === 0}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <span className="px-1">
                Preview {previewRowIdx + 1}/{csvData.length}
              </span>
              <button
                type="button"
                aria-label="Next preview row"
                onClick={() => setPreviewRowIdx((i) => Math.min(csvData.length - 1, i + 1))}
                className="p-0.5 hover:text-white disabled:opacity-30"
                disabled={previewRowIdx >= csvData.length - 1}
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
          <select
            aria-label="PDF batch split"
            className="h-9 rounded-md border border-white/15 bg-[#050505] px-2.5 text-xs font-mono text-zinc-200"
            value={batchSplit}
            onChange={(e) => setBatchSplit(Number(e.target.value))}
          >
            <option value={100}>100 / PDF (Auto ZIP)</option>
            <option value={50}>50 / PDF (ZIP)</option>
            <option value={250}>250 / PDF (ZIP)</option>
            <option value={0}>Single PDF (All)</option>
          </select>
          {generating ? (
            <Button
              variant="destructive"
              size="sm"
              onClick={() => {
                cancelRef.current = true;
              }}
            >
              Cancel Run
            </Button>
          ) : (
            <Button
              className="zuup-btn bg-[#FF3D7F] hover:bg-[#e62e6e] text-white shadow-[0_0_20px_rgba(255,61,127,0.28)]"
              onClick={generatePDFs}
              disabled={!templateUrl || csvData.length === 0}
            >
              <Download className="h-4 w-4 mr-2" /> Generate &amp; Export
            </Button>
          )}
        </div>
      </div>

      {progress && (
        <div className="bg-[#0b0b0f] border-b border-white/10 px-6 py-2.5 flex items-center gap-4">
          <div className="flex-1 h-2 bg-white/10 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#FF3D7F] transition-all duration-200"
              style={{
                width: `${Math.max(4, Math.round((progress.done / Math.max(1, progress.total)) * 100))}%`,
              }}
            />
          </div>
          <span className="font-mono text-xs text-zinc-300 shrink-0">{progress.stage}</span>
        </div>
      )}

      <div className="flex-1 flex overflow-hidden">
        {/* Left Sidebar: Uploads & Mapping */}
        <div className="w-80 border-r border-white/10 bg-[#08080b] p-5 overflow-y-auto shrink-0 space-y-6">
          <div>
            <h3 className="font-semibold text-xs mb-3 flex items-center gap-2 uppercase tracking-wider text-zinc-400">
              <ImageIcon className="h-4 w-4 text-[#FF3D7F]" /> 1. Template
            </h3>
            <input
              type="file"
              accept="image/png, image/jpeg"
              className="hidden"
              ref={templateInputRef}
              onChange={handleTemplateUpload}
            />
            <Button
              variant="outline"
              className="w-full justify-start bg-[#050505] border-white/15"
              onClick={() => templateInputRef.current?.click()}
            >
              <Upload className="h-4 w-4 mr-2" />
              {templateUrl ? "Change Template" : "Upload Template"}
            </Button>
            <div className="mt-2.5 grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => applyStarterTemplate("obsidian")}
                className="text-[11px] font-mono px-2 py-1.5 rounded border border-white/10 bg-[#050505] hover:border-[#FF3D7F]/60 text-zinc-300"
              >
                Obsidian
              </button>
              <button
                type="button"
                onClick={() => applyStarterTemplate("editorial")}
                className="text-[11px] font-mono px-2 py-1.5 rounded border border-white/10 bg-[#050505] hover:border-[#FF3D7F]/60 text-zinc-300"
              >
                Editorial
              </button>
              <button
                type="button"
                onClick={() => applyStarterTemplate("minimal")}
                className="text-[11px] font-mono px-2 py-1.5 rounded border border-white/10 bg-[#050505] hover:border-[#FF3D7F]/60 text-zinc-300"
              >
                Minimal
              </button>
            </div>
          </div>

          <div className="pt-5 border-t border-white/10">
            <h3 className="font-semibold text-xs mb-3 flex items-center gap-2 uppercase tracking-wider text-zinc-400">
              <Sparkles className="h-4 w-4 text-[#FF3D7F]" /> AI Layout
            </h3>
            <Button
              variant="secondary"
              className="w-full justify-start bg-[#FF3D7F]/12 hover:bg-[#FF3D7F]/20 border border-[#FF3D7F]/35 text-[#ff8ab3]"
              onClick={() => setShowAiDialog(true)}
              disabled={!templateUrl}
            >
              <Wand className="h-4 w-4 mr-2" /> Generate with AI
            </Button>
          </div>

          <div className="pt-5 border-t border-white/10 space-y-4">
            <h3 className="font-semibold text-xs flex items-center gap-2 uppercase tracking-wider text-zinc-400">
              <Type className="h-4 w-4 text-[#FF3D7F]" /> 2. Data Source
            </h3>
            <input
              type="file"
              accept=".csv"
              className="hidden"
              ref={csvInputRef}
              onChange={handleCsvUpload}
            />
            <Button
              variant="outline"
              className="w-full justify-start bg-[#050505] border-white/15"
              onClick={() => csvInputRef.current?.click()}
            >
              <Upload className="h-4 w-4 mr-2" />
              {csvData.length > 0 ? `Replace CSV (${csvData.length} rows)` : "Upload CSV"}
            </Button>

            <div className="p-3.5 rounded-xl bg-[#050505] border border-white/10 space-y-2.5">
              <div className="text-[11px] font-mono uppercase text-zinc-400 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-[#FF3D7F]" /> Or Generate Batch Count
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Input
                  type="number"
                  min={1}
                  max={2500}
                  value={batchCount}
                  onChange={(e) => setBatchCount(Number(e.target.value))}
                  className="h-8 text-xs bg-[#0b0b0f]"
                  placeholder="Count"
                />
                <Input
                  value={batchPrefix}
                  onChange={(e) => setBatchPrefix(e.target.value)}
                  className="h-8 text-xs bg-[#0b0b0f]"
                  placeholder="Prefix"
                />
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="w-full h-8 text-xs"
                onClick={generateNumberedRows}
              >
                Queue {batchCount} Certificates
              </Button>
            </div>

            {csvColumns.length > 0 && (
              <div className="space-y-3 bg-[#050505] p-4 rounded-xl border border-white/10">
                <h4 className="text-xs font-semibold text-white uppercase tracking-wide">
                  Column Mapping
                </h4>
                <div>
                  <Label className="text-xs">Name Column *</Label>
                  <select
                    className="w-full h-9 rounded-md border border-white/15 bg-[#0b0b0f] px-3 py-1 text-sm mt-1"
                    value={nameColumn}
                    onChange={(e) => setNameColumn(e.target.value)}
                  >
                    <option value="">Select column...</option>
                    {csvColumns.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <Label className="text-xs">Email Column (optional)</Label>
                  <select
                    className="w-full h-9 rounded-md border border-white/15 bg-[#0b0b0f] px-3 py-1 text-sm mt-1"
                    value={emailColumn}
                    onChange={(e) => setEmailColumn(e.target.value)}
                  >
                    <option value="">None</option>
                    {csvColumns.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <Label className="text-xs">Issued For</Label>
                  <Input
                    value={issuedFor}
                    onChange={(e) => setIssuedFor(e.target.value)}
                    className="h-9 mt-1 bg-[#0b0b0f]"
                  />
                </div>
                <div>
                  <Label className="text-xs">Issued Date</Label>
                  <Input
                    type="date"
                    value={issuedDate}
                    onChange={(e) => setIssuedDate(e.target.value)}
                    className="h-9 mt-1 bg-[#0b0b0f]"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Main Canvas Area */}
        <div className="flex-1 overflow-auto bg-[#050505] flex items-center justify-center relative p-8">
          {templateUrl ? (
            <div
              ref={canvasRef}
              className="relative shadow-2xl ring-1 ring-white/15 select-none bg-white"
              style={{ width: "100%", maxWidth: "1000px", aspectRatio: "auto" }}
              onClick={() => setSelectedElementId(null)}
            >
              <img
                src={templateUrl}
                alt="Template"
                className="w-full h-auto block pointer-events-none"
              />

              {elements.map((el) => (
                <Rnd
                  key={el.id}
                  position={{ x: el.x, y: el.y }}
                  size={
                    el.type === "qr"
                      ? { width: el.width || 100, height: el.height || 100 }
                      : { width: el.width || DEFAULT_TEXT_WIDTH, height: "auto" }
                  }
                  onDragStop={(_e, d) => updateElement(el.id, { x: d.x, y: d.y })}
                  onResizeStop={(_e, _dir, ref, _delta, pos) => {
                    if (el.type === "qr") {
                      updateElement(el.id, {
                        width: parseInt(ref.style.width),
                        height: parseInt(ref.style.height),
                        x: pos.x,
                        y: pos.y,
                      });
                    } else {
                      updateElement(el.id, {
                        width: parseInt(ref.style.width),
                        x: pos.x,
                        y: pos.y,
                      });
                    }
                  }}
                  bounds="parent"
                  onClick={(e: React.MouseEvent) => {
                    e.stopPropagation();
                    setSelectedElementId(el.id);
                  }}
                  className={`absolute group cursor-move ${selectedElementId === el.id ? "ring-2 ring-[#FF3D7F] ring-offset-2 z-20" : "hover:ring-1 hover:ring-[#FF3D7F]/60 z-10"}`}
                  style={{
                    color: el.color,
                    fontSize: `${el.fontSize}px`,
                    fontFamily: el.fontFamily,
                    lineHeight: 1,
                  }}
                  enableResizing={
                    el.type === "qr"
                      ? true
                      : {
                          left: true,
                          right: true,
                          top: false,
                          bottom: false,
                          topLeft: false,
                          topRight: false,
                          bottomLeft: false,
                          bottomRight: false,
                        }
                  }
                >
                  {el.type === "qr" ? (
                    <div className="w-full h-full bg-white/90 rounded border border-zinc-300 flex items-center justify-center overflow-hidden">
                      <QrCode className="w-1/2 h-1/2 text-black/60" />
                    </div>
                  ) : (
                    <div
                      className="px-1 w-full"
                      style={{ textAlign: el.textAlign, whiteSpace: "nowrap", overflow: "visible" }}
                    >
                      {resolvePreviewText(el)}
                    </div>
                  )}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      removeElement(el.id);
                    }}
                    className="absolute -top-3 -right-3 bg-red-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity z-30"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Rnd>
              ))}
            </div>
          ) : (
            <div className="text-zinc-400 flex flex-col items-center gap-4 bg-[#0b0b0f] p-10 rounded-3xl border border-white/10 border-dashed max-w-md text-center">
              <ImageIcon className="h-14 w-14 text-zinc-600" />
              <div>
                <p className="text-lg font-medium text-white">
                  Upload or pick a starter certificate template
                </p>
                <p className="text-xs text-zinc-400 mt-1">
                  Arrow keys nudge selected elements; Ctrl+Z undoes edits.
                </p>
              </div>
              <div className="flex flex-wrap gap-2 justify-center">
                <Button
                  className="bg-[#FF3D7F] hover:bg-[#e62e6e] text-white"
                  onClick={() => templateInputRef.current?.click()}
                >
                  Choose Template File
                </Button>
                <Button variant="outline" onClick={() => applyStarterTemplate("obsidian")}>
                  Try Obsidian Starter
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Right Sidebar: Elements & Properties */}
        <div className="w-80 border-l border-white/10 bg-[#08080b] p-5 overflow-y-auto shrink-0 space-y-6 flex flex-col">
          <div>
            <h3 className="font-semibold text-xs mb-3 flex items-center gap-2 uppercase tracking-wider text-zinc-400">
              <Plus className="h-4 w-4 text-[#FF3D7F]" /> 3. Add Elements
            </h3>
            <div className="space-y-2">
              <Button
                variant="secondary"
                className="w-full justify-start text-xs h-9 bg-[#050505]"
                onClick={() => addElement("qr", "QR Code")}
                disabled={!templateUrl}
              >
                <QrCode className="h-4 w-4 mr-2 text-[#FF3D7F]" /> QR Code
              </Button>
              <Button
                variant="secondary"
                className="w-full justify-start text-xs h-9 bg-[#050505]"
                onClick={() => addElement("code", "{Certificate No}")}
                disabled={!templateUrl}
              >
                <Hash className="h-4 w-4 mr-2 text-[#FF3D7F]" /> Certificate No.
              </Button>
              <Button
                variant="secondary"
                className="w-full justify-start text-xs h-9 bg-[#050505]"
                onClick={() => addElement("date", "{Date}")}
                disabled={!templateUrl}
              >
                <Calendar className="h-4 w-4 mr-2 text-[#FF3D7F]" /> Issued Date
              </Button>
              <Button
                variant="secondary"
                className="w-full justify-start text-xs h-9 bg-[#050505]"
                onClick={() => addElement("text", "Certificate Label")}
                disabled={!templateUrl}
              >
                <Type className="h-4 w-4 mr-2 text-[#FF3D7F]" /> Custom Text
              </Button>
            </div>

            {csvColumns.length > 0 && (
              <div className="mt-5">
                <h4 className="text-xs font-semibold text-white mb-2.5 uppercase tracking-wide">
                  CSV / Batch Columns
                </h4>
                <div className="flex flex-col gap-2">
                  {csvColumns.map((c) => (
                    <Button
                      key={c}
                      variant="outline"
                      size="sm"
                      className="justify-start h-8 text-xs bg-[#050505] border-white/15"
                      onClick={() => addElement("csv", `{${c}}`, c)}
                      disabled={!templateUrl}
                    >
                      <Type className="h-3 w-3 mr-2 text-zinc-400" /> {c}
                    </Button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {selectedElement && (
            <div className="pt-5 border-t border-white/10 mt-auto">
              <h3 className="font-semibold text-xs mb-3 flex items-center gap-2 uppercase tracking-wider text-zinc-400">
                <Settings className="h-4 w-4 text-[#FF3D7F]" /> Properties
              </h3>
              <div className="space-y-3.5 bg-[#050505] p-4 rounded-xl border border-white/10">
                <div className="text-sm font-semibold truncate text-[#FF3D7F]">
                  {selectedElement.label}
                </div>

                {selectedElement.type === "text" && (
                  <div>
                    <Label className="text-xs font-medium">Static Text</Label>
                    <Input
                      value={selectedElement.label}
                      onChange={(e) => updateElement(selectedElement.id, { label: e.target.value })}
                      className="h-9 mt-1 bg-[#0b0b0f]"
                    />
                  </div>
                )}

                {selectedElement.type !== "qr" && (
                  <>
                    <div>
                      <Label className="text-xs font-medium">Font Family</Label>
                      <select
                        className="w-full h-9 rounded-md border border-white/15 bg-[#0b0b0f] px-3 py-1 text-sm mt-1"
                        value={selectedElement.fontFamily}
                        onChange={(e) =>
                          updateElement(selectedElement.id, { fontFamily: e.target.value })
                        }
                        style={{ fontFamily: selectedElement.fontFamily }}
                      >
                        {GOOGLE_FONTS.map((f) => (
                          <option key={f} value={f} style={{ fontFamily: f }}>
                            {f}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <Label className="text-xs font-medium">Font Size (px)</Label>
                      <Input
                        type="number"
                        value={selectedElement.fontSize}
                        onChange={(e) =>
                          updateElement(selectedElement.id, { fontSize: Number(e.target.value) })
                        }
                        className="h-9 mt-1 bg-[#0b0b0f]"
                      />
                    </div>
                    <div>
                      <Label className="text-xs font-medium">Alignment</Label>
                      <div className="flex gap-2 mt-1">
                        <Button
                          type="button"
                          variant={selectedElement.textAlign === "left" ? "default" : "outline"}
                          size="sm"
                          className="flex-1 h-9"
                          onClick={() => updateElement(selectedElement.id, { textAlign: "left" })}
                          aria-label="Align left"
                        >
                          <AlignLeft className="h-4 w-4" />
                        </Button>
                        <Button
                          type="button"
                          variant={selectedElement.textAlign === "center" ? "default" : "outline"}
                          size="sm"
                          className="flex-1 h-9"
                          onClick={() => updateElement(selectedElement.id, { textAlign: "center" })}
                          aria-label="Align center"
                        >
                          <AlignCenter className="h-4 w-4" />
                        </Button>
                        <Button
                          type="button"
                          variant={selectedElement.textAlign === "right" ? "default" : "outline"}
                          size="sm"
                          className="flex-1 h-9"
                          onClick={() => updateElement(selectedElement.id, { textAlign: "right" })}
                          aria-label="Align right"
                        >
                          <AlignRight className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                    <div>
                      <Label className="text-xs font-medium">Text Color</Label>
                      <div className="flex gap-2 mt-1">
                        <Input
                          type="color"
                          value={selectedElement.color}
                          onChange={(e) =>
                            updateElement(selectedElement.id, { color: e.target.value })
                          }
                          className="h-9 w-14 p-1 cursor-pointer bg-[#0b0b0f]"
                        />
                        <Input
                          type="text"
                          value={selectedElement.color}
                          onChange={(e) =>
                            updateElement(selectedElement.id, { color: e.target.value })
                          }
                          className="h-9 flex-1 font-mono text-xs bg-[#0b0b0f] uppercase"
                        />
                      </div>
                    </div>
                  </>
                )}
                {selectedElement.type === "qr" && (
                  <div className="text-xs text-zinc-400 leading-relaxed">
                    Resize the QR code directly on the canvas using its handles.
                  </div>
                )}
                <div className="flex gap-2 pt-2 border-t border-white/10">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="flex-1 text-xs"
                    onClick={centerSelectedHorizontally}
                  >
                    <AlignHorizontalJustifyCenter className="h-3.5 w-3.5 mr-1" /> Center X
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="flex-1 text-xs"
                    onClick={duplicateSelected}
                  >
                    <CopyIcon className="h-3.5 w-3.5 mr-1" /> Duplicate
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* AI Generation Dialog */}
      {showAiDialog && (
        <div className="fixed inset-0 z-[200] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0b0b0f] border border-white/15 rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="flex items-center justify-between p-6 border-b border-white/10">
              <h3 className="text-lg font-bold flex items-center gap-2">
                <Wand className="h-5 w-5 text-[#FF3D7F]" /> AI Certificate Design
              </h3>
              <Button variant="ghost" size="icon" onClick={() => setShowAiDialog(false)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <Label className="text-xs font-medium">Design prompt</Label>
                <textarea
                  className="w-full min-h-[100px] rounded-xl border border-white/15 bg-[#050505] px-4 py-3 text-sm mt-1.5 resize-none"
                  placeholder='e.g. "Bold centered recipient name, dark slate typography, bottom-right QR seal."'
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                />
              </div>
              <div>
                <Label className="text-xs font-medium">Logo URL (optional)</Label>
                <Input
                  value={aiLogoUrl}
                  onChange={(e) => setAiLogoUrl(e.target.value)}
                  placeholder="https://zuup.dev/zuupw.png"
                  className="mt-1.5 bg-[#050505]"
                />
              </div>
            </div>
            <div className="flex gap-3 p-6 border-t border-white/10">
              <Button variant="outline" className="flex-1" onClick={() => setShowAiDialog(false)}>
                Cancel
              </Button>
              <Button
                className="flex-1 bg-[#FF3D7F] hover:bg-[#e62e6e] text-white"
                onClick={handleAiGenerate}
                disabled={!aiPrompt.trim() || aiLoading}
              >
                {aiLoading ? "Generating..." : "Generate Layout"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
