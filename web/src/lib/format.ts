export function formatRupiah(amount: number, masked = false): string {
  if (masked) return 'Rp ••••••';
  const sign = amount < 0 ? '-' : '';
  const abs = Math.abs(Math.round(amount));
  return `${sign}Rp ${new Intl.NumberFormat('id-ID').format(abs)}`;
}

export function formatShortDate(iso: string | null): string {
  if (!iso) return 'Tanpa tanggal';
  const d = new Date(iso);
  return d.toLocaleDateString('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

export function formatTime(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function toDateKey(d: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function toLocalDateTimeInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export interface QuickCaptureResult {
  kind: 'transaction' | 'task';
  txType?: 'income' | 'expense';
  amount?: number;
  walletHint?: string | null;
  title: string;
  dueAt?: string;
  priority?: 'low' | 'medium' | 'high' | 'critical';
}

const INCOME_WORDS = ['gaji', 'masuk', 'bonus', 'terima', 'dividen', 'freelance', 'dapat'];
const WALLETS = ['bca', 'mandiri', 'bni', 'bri', 'jago', 'seabank', 'gopay', 'ovo', 'dana', 'shopeepay', 'cash', 'tunai'];

/**
 * Pengurai 1-baris cepat bahasa Indonesia:
 * - "Kopi kenangan 28rb gopay" -> transaksi pengeluaran Rp 28.000
 * - "Gaji 8.5jt bca" -> transaksi pemasukan Rp 8.500.000
 * - "Meeting klien besok 14:00 !tinggi" -> agenda kalender
 */
export function parseQuickCapture(raw: string): QuickCaptureResult | null {
  const text = raw.trim();
  if (!text) return null;
  const lower = text.toLowerCase();

  // Cek apakah mengandung nominal uang (misal 25rb, 1.5jt, 50000, 30k)
  const moneyMatch = text.match(/(?:rp\.?\s*)?(\d+(?:[.,]\d+)?)\s*(jt|juta|rb|ribu|k)\b|(?:rp\.?\s*)(\d{4,})\b/i);
  const looksLikeTask =
    /^(ingatkan|agenda|jadwal|tugas|todo|meeting|bayar|rapat)\b/i.test(lower) ||
    /!(kritis|urgent|tinggi|penting)/i.test(lower) ||
    /\b\d{1,2}[:.]\d{2}\b/.test(lower);

  if (moneyMatch && !looksLikeTask) {
    let rawNum = (moneyMatch[1] || moneyMatch[3] || '0').replace(',', '.');
    const unit = (moneyMatch[2] || '').toLowerCase();
    let mult = 1;
    if (unit === 'jt' || unit === 'juta') mult = 1_000_000;
    else if (unit === 'rb' || unit === 'ribu' || unit === 'k') mult = 1_000;
    else if (rawNum.includes('.') && rawNum.split('.')[1]?.length === 3) {
      rawNum = rawNum.replace(/\./g, '');
    }

    const amount = Math.round(Number(rawNum) * mult);
    if (Number.isFinite(amount) && amount > 0) {
      const txType = INCOME_WORDS.some((w) => lower.includes(w)) ? 'income' : 'expense';
      const walletHint = WALLETS.find((w) => new RegExp(`\\b${w}\\b`, 'i').test(lower)) ?? null;
      let note = text.replace(moneyMatch[0], '').trim();
      if (walletHint) note = note.replace(new RegExp(`\\b${walletHint}\\b`, 'ig'), '').trim();
      return {
        kind: 'transaction',
        txType,
        amount,
        walletHint,
        title: note.replace(/\s{2,}/g, ' ').trim() || (txType === 'income' ? 'Pemasukan cepat' : 'Pengeluaran cepat'),
      };
    }
  }

  // Selain itu, perlakukan sebagai Agenda / Tugas
  let clean = text.replace(/^(ingatkan|agenda|jadwal|tugas|todo)\s+/i, '').trim();
  let priority: 'low' | 'medium' | 'high' | 'critical' = 'medium';
  if (/!(kritis|urgent)/i.test(clean)) {
    priority = 'critical';
    clean = clean.replace(/!(kritis|urgent)/gi, '').trim();
  } else if (/!(tinggi|penting)/i.test(clean)) {
    priority = 'high';
    clean = clean.replace(/!(tinggi|penting)/gi, '').trim();
  }

  const due = new Date();
  if (/\bbesok\b/i.test(clean)) {
    due.setDate(due.getDate() + 1);
    clean = clean.replace(/\bbesok\b/gi, '').trim();
  } else if (/\blusa\b/i.test(clean)) {
    due.setDate(due.getDate() + 2);
    clean = clean.replace(/\blusa\b/gi, '').trim();
  }

  const timeMatch = clean.match(/\b(\d{1,2})[:.](\d{2})\b/);
  if (timeMatch) {
    due.setHours(Number(timeMatch[1]), Number(timeMatch[2]), 0, 0);
    clean = clean.replace(timeMatch[0], '').replace(/\bjam\b/gi, '').trim();
  } else {
    due.setHours(due.getHours() + 1, 0, 0, 0);
  }

  return {
    kind: 'task',
    title: clean || text,
    dueAt: due.toISOString(),
    priority,
  };
}
