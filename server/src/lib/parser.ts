export interface ParsedQuickTx {
  kind: 'transaction';
  type: 'income' | 'expense';
  amount: number;
  walletHint: string | null;
  note: string;
}

export interface ParsedQuickTask {
  kind: 'task';
  title: string;
  dueAt: Date;
  priority: 'low' | 'medium' | 'high' | 'critical';
}

export type ParsedMessage = ParsedQuickTx | ParsedQuickTask | null;

const INCOME_KEYWORDS = ['gaji', 'masuk', 'bonus', 'terima', 'dividen', 'freelance', 'transfer masuk', 'dapat'];
const TASK_PREFIXES = ['ingatkan ', 'ingat ', 'agenda ', 'jadwal ', 'tugas ', 'todo '];

/**
 * Mengurai teks singkat bahasa Indonesia seperti:
 * - "kopi kenangan 28rb gopay" -> expense Rp 28.000 via gopay
 * - "gaji 8.5jt bca" -> income Rp 8.500.000 via bca
 * - "ingatkan bayar listrik besok 19:00 !kritis" -> task
 */
export function parseQuickText(raw: string): ParsedMessage {
  const text = raw.trim();
  if (!text) return null;
  const lower = text.toLowerCase();

  // 1. Cek apakah perintah tugas / agenda
  const matchedPrefix = TASK_PREFIXES.find((p) => lower.startsWith(p));
  if (matchedPrefix) {
    let clean = text.slice(matchedPrefix.length).trim();
    let priority: 'low' | 'medium' | 'high' | 'critical' = 'medium';

    if (lower.includes('!kritis') || lower.includes('!urgent')) {
      priority = 'critical';
      clean = clean.replace(/!(kritis|urgent)/gi, '').trim();
    } else if (lower.includes('!tinggi') || lower.includes('!penting')) {
      priority = 'high';
      clean = clean.replace(/!(tinggi|penting)/gi, '').trim();
    }

    const dueAt = new Date();
    if (/\bbesok\b/i.test(clean)) {
      dueAt.setDate(dueAt.getDate() + 1);
      clean = clean.replace(/\bbesok\b/gi, '').trim();
    } else if (/\blusa\b/i.test(clean)) {
      dueAt.setDate(dueAt.getDate() + 2);
      clean = clean.replace(/\blusa\b/gi, '').trim();
    }

    const timeMatch = clean.match(/\b(\d{1,2})[:.](\d{2})\b/);
    if (timeMatch) {
      dueAt.setHours(Number(timeMatch[1]), Number(timeMatch[2]), 0, 0);
      clean = clean.replace(timeMatch[0], '').replace(/\bjam\b/gi, '').trim();
    } else {
      dueAt.setHours(dueAt.getHours() + 1, 0, 0, 0);
    }

    return {
      kind: 'task',
      title: clean || 'Agenda baru',
      dueAt,
      priority,
    };
  }

  // 2. Cek apakah catatan transaksi (mengandung nominal seperti 25rb, 1.5jt, 50000, 35k)
  const amountRegex = /(?:rp\.?\s*)?(\d+(?:[.,]\d+)?)\s*(jt|juta|rb|ribu|k)?\b/i;
  const match = text.match(amountRegex);
  if (!match) return null;

  let numStr = match[1].replace(',', '.');
  const unit = (match[2] || '').toLowerCase();
  let multiplier = 1;
  if (unit === 'jt' || unit === 'juta') multiplier = 1_000_000;
  else if (unit === 'rb' || unit === 'ribu' || unit === 'k') multiplier = 1_000;
  else if (numStr.includes('.') && numStr.split('.')[1].length === 3) {
    // Format ribuan Indonesia seperti 50.000
    numStr = numStr.replace(/\./g, '');
  }

  const amount = Math.round(Number(numStr) * multiplier);
  if (!Number.isFinite(amount) || amount <= 0) return null;

  const isIncome = INCOME_KEYWORDS.some((kw) => lower.includes(kw));

  // Cari nama dompet umum di kata-kata tersisa
  const commonWallets = ['bca', 'mandiri', 'bni', 'bri', 'jago', 'seabank', 'gopay', 'ovo', 'dana', 'shopeepay', 'cash', 'tunai'];
  const walletHint = commonWallets.find((w) => new RegExp(`\\b${w}\\b`, 'i').test(lower)) ?? null;

  let note = text.replace(match[0], '').trim();
  if (walletHint) {
    note = note.replace(new RegExp(`\\b${walletHint}\\b`, 'ig'), '').trim();
  }
  note = note.replace(/\s{2,}/g, ' ').trim();

  return {
    kind: 'transaction',
    type: isIncome ? 'income' : 'expense',
    amount,
    walletHint,
    note: note || (isIncome ? 'Pemasukan cepat' : 'Pengeluaran cepat'),
  };
}

export function formatRupiah(value: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value);
}
