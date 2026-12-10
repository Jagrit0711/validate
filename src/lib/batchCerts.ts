import { supabase } from "@/lib/supabase";

export type CertSeedRow = {
  name: string;
  email: string;
  issued_for: string;
  issued_date: string;
  extra?: Record<string, string>;
};

export type MintedCertRow = CertSeedRow & {
  code: string;
  verifyUrl: string;
};

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function genCryptoCode(): string {
  const bytes = new Uint8Array(8);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 8; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  let s = "";
  for (let i = 0; i < 8; i++) {
    s += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return `ZUP-${s.slice(0, 4)}-${s.slice(4)}`;
}

export function generateUniqueCodes(count: number): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  while (out.length < count) {
    const code = genCryptoCode();
    if (!seen.has(code)) {
      seen.add(code);
      out.push(code);
    }
  }
  return out;
}

export async function insertValidateBatches(
  rows: CertSeedRow[],
  origin: string,
  onProgress?: (done: number, total: number, stage: string) => void,
  chunkSize = 100,
): Promise<{ minted: MintedCertRow[]; error?: string }> {
  if (!rows.length) return { minted: [] };
  const codes = generateUniqueCodes(rows.length);
  const minted: MintedCertRow[] = rows.map((r, idx) => ({
    ...r,
    code: codes[idx],
    verifyUrl: `${origin}/v/${codes[idx]}`,
  }));

  for (let start = 0; start < minted.length; start += chunkSize) {
    const end = Math.min(start + chunkSize, minted.length);
    let chunk = minted.slice(start, end);
    let attempts = 0;
    let lastError: string | undefined;

    while (attempts < 3) {
      const payload = chunk.map((r) => ({
        code: r.code,
        name: r.name,
        email: r.email || "not-provided@zuup.dev",
        issued_for: r.issued_for,
        issued_date: r.issued_date,
      }));
      const { error } = await supabase.from("validate").insert(payload);
      if (!error) {
        lastError = undefined;
        break;
      }
      lastError = error.message;
      // Retry with fresh codes only on unique constraint violation
      if (error.code === "23505" || error.message.toLowerCase().includes("duplicate")) {
        const fresh = generateUniqueCodes(chunk.length);
        chunk = chunk.map((r, idx) => ({
          ...r,
          code: fresh[idx],
          verifyUrl: `${origin}/v/${fresh[idx]}`,
        }));
        for (let i = 0; i < chunk.length; i++) {
          minted[start + i] = chunk[i];
        }
        attempts++;
      } else {
        break;
      }
    }

    if (lastError) {
      return {
        minted: minted.slice(0, start),
        error: `Batch ${Math.floor(start / chunkSize) + 1} failed (${start}/${minted.length} saved): ${lastError}`,
      };
    }

    onProgress?.(end, minted.length, `Saved ${end} / ${minted.length} database records…`);
    await new Promise((r) => setTimeout(r, 0));
  }

  return { minted };
}

export function buildIssuedCsv(rows: MintedCertRow[]): string {
  const esc = (v: string) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const header = ["code", "name", "email", "issued_for", "issued_date", "verify_url"].join(",");
  const lines = rows.map((r) =>
    [r.code, r.name, r.email, r.issued_for, r.issued_date, r.verifyUrl].map(esc).join(","),
  );
  return [header, ...lines].join("\n");
}
