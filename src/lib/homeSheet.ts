// "Skema til hjemmeblodtryksmåling": 3 dage × (morgen 1-3, aften 1-3) + gennemsnit – som det skema lægen udleverer.
import type { jsPDF } from 'jspdf';
import type { BPReading, Profile } from '@shared/types';
import { dateKey } from '@shared/dates';

type T = (k: string, p?: Record<string, string | number>) => string;
const clean = (s: string) => s.replace(/≥/g, '>=').replace(/[–—]/g, '-').replace(/[^\x00-\xFF]/g, '');
const SLATE: [number, number, number] = [94, 116, 128];
const MINT: [number, number, number] = [211, 227, 230];

export interface SheetDay { date: string; morning: BPReading[]; evening: BPReading[] }

/** De 3 seneste dage med målinger; maks. 3 målinger pr. tidspunkt (seneste session). */
export function sheetDays(readings: BPReading[]): SheetDay[] {
  const sorted = [...readings].sort((a, b) => a.measured_at.localeCompare(b.measured_at));
  const keys = [...new Set(sorted.map((r) => dateKey(r.measured_at)))].slice(-3);
  return keys.map((k) => {
    const day = sorted.filter((r) => dateKey(r.measured_at) === k);
    return {
      date: k,
      morning: day.filter((r) => r.period === 'morning' || r.period === 'night').slice(-3),
      evening: day.filter((r) => r.period === 'afternoon' || r.period === 'evening').slice(-3),
    };
  });
}

function check(doc: jsPDF, x: number, y: number) {
  doc.setDrawColor(255); doc.setLineWidth(0.5);
  doc.line(x, y - 1.2, x + 1, y); doc.line(x + 1, y, x + 2.8, y - 2.6);
}

export function drawHomeSheet(doc: jsPDF, readings: BPReading[], o: { t: T; locale: string; profile: Profile | null; name: string | null; weight: number | null }) {
  const { t, locale, profile } = o;
  const M = 14, W = 210 - 2 * M;
  const days = sheetDays(readings);

  // Titel
  doc.setTextColor(60, 66, 72); doc.setFont('helvetica', 'bold'); doc.setFontSize(20);
  doc.text(clean(t('sheet.title')), M + 4, 18);
  doc.setFontSize(9); doc.setTextColor(110, 107, 255); doc.text('PressureLife AI', 210 - M, 18, { align: 'right' });

  // Vejledningsboks
  doc.setFillColor(...SLATE); doc.roundedRect(M, 25, W, 58, 5, 5, 'F');
  doc.setTextColor(255); doc.setFontSize(13); doc.text(clean(t('sheet.guide')), M + 8, 36);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.3);
  const col = (items: string[], x: number) => {
    let y = 45;
    for (const it of items) {
      check(doc, x, y);
      const lines = doc.splitTextToSize(clean(t(it)), W / 2 - 16);
      doc.text(lines, x + 5, y); y += lines.length * 3.6 + 1.8;
    }
  };
  col(['sheet.g1', 'sheet.g2', 'sheet.g3', 'sheet.g4'], M + 8);
  col(['sheet.g5', 'sheet.g6', 'sheet.g7', 'sheet.g8'], M + W / 2 + 2);

  // Personfelter
  doc.setTextColor(40); doc.setFontSize(9.5);
  const field = (label: string, value: string, x: number, y: number, w: number) => {
    doc.setFont('helvetica', 'normal'); doc.text(clean(label) + ':', x, y);
    const lx = x + doc.getTextWidth(clean(label) + ':') + 2;
    doc.setDrawColor(150); doc.setLineWidth(0.2); doc.line(lx, y + 0.8, x + w, y + 0.8);
    if (value) { doc.setFont('helvetica', 'bold'); doc.text(clean(value), lx + 1, y - 0.3); }
  };
  field(t('sheet.name'), o.name ?? '', M, 93, 100);
  field(t('sheet.cpr'), '', M + 110, 93, W - 110);
  field(t('sheet.doctor'), profile?.doctor_name ?? '', M, 102, 100);
  field(t('sheet.height'), profile?.height_cm ? `${profile.height_cm} cm` : '', M + 110, 102, 32);
  field(t('sheet.weight'), o.weight ? `${o.weight} kg` : '', M + 146, 102, W - 146);

  // Tabeller
  const LW = 46, CW = 19, AW = W - LW - 6 * CW;
  let y = 108;
  for (let i = 0; i < 3; i++) {
    const d = days[i];
    const h1 = 10, h2 = 7, rh = 11;
    doc.setFillColor(...SLATE); doc.rect(M, y, W, h1 + h2, 'F');
    doc.setFillColor(...MINT); doc.rect(M + LW, y + h1, 6 * CW, h2, 'F');
    doc.setTextColor(255); doc.setFont('helvetica', 'bold'); doc.setFontSize(15);
    doc.text(clean(`${t('sheet.day')} ${i + 1}`), M + LW / 2, y + 9, { align: 'center' });
    if (d) { doc.setFontSize(7.5); doc.setFont('helvetica', 'normal'); doc.text(clean(new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(d.date + 'T12:00:00'))), M + LW / 2, y + 14.5, { align: 'center' }); }
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5);
    doc.text(clean(t('sheet.morning')), M + LW + 1.5 * CW, y + 6.5, { align: 'center' });
    doc.text(clean(t('sheet.evening')), M + LW + 4.5 * CW, y + 6.5, { align: 'center' });
    doc.text(clean(t('sheet.avg')), M + LW + 6 * CW + AW / 2, y + 10.5, { align: 'center' });
    doc.setTextColor(40); doc.setFontSize(9);
    for (let c = 0; c < 6; c++) doc.text(String((c % 3) + 1), M + LW + c * CW + CW / 2, y + h1 + 5, { align: 'center' });

    const cells = d ? [...pad(d.morning), ...pad(d.evening)] : Array(6).fill(null);
    const all = d ? [...d.morning, ...d.evening] : [];
    const avg = (f: (r: BPReading) => number | null) => { const v = all.map(f).filter((x): x is number => x != null); return v.length ? String(Math.round(v.reduce((a, b) => a + b, 0) / v.length)) : ''; };
    const rows: [string, (r: BPReading) => number | null, string][] = [
      [t('sheet.sys'), (r) => r.systolic, avg((r) => r.systolic)],
      [t('sheet.dia'), (r) => r.diastolic, avg((r) => r.diastolic)],
      [t('sheet.pulse'), (r) => r.pulse, avg((r) => r.pulse)],
    ];
    let ry = y + h1 + h2;
    doc.setDrawColor(...SLATE); doc.setLineWidth(0.25);
    for (const [label, f, a] of rows) {
      doc.rect(M, ry, W, rh);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(60);
      doc.text(doc.splitTextToSize(clean(label), LW - 10), M + 7, ry + (label.includes('(') ? 4.8 : 6.8));
      doc.setFontSize(10.5); doc.setTextColor(25);
      cells.forEach((r, c) => {
        const x = M + LW + c * CW;
        doc.line(x, ry, x, ry + rh);
        const v = r ? f(r) : null;
        if (v != null) doc.text(String(v), x + CW / 2, ry + 7, { align: 'center' });
      });
      doc.line(M + LW + 6 * CW, ry, M + LW + 6 * CW, ry + rh);
      doc.setFont('helvetica', 'bold'); doc.text(a, M + LW + 6 * CW + AW / 2, ry + 7, { align: 'center' });
      ry += rh;
    }
    // lodrette streger i header
    doc.setDrawColor(255); doc.setLineWidth(0.3);
    for (let c = 1; c < 6; c++) doc.line(M + LW + c * CW, y + h1, M + LW + c * CW, y + h1 + h2);
    doc.line(M + LW + 3 * CW, y + 1.5, M + LW + 3 * CW, y + h1 + h2);
    y = ry + 6;
  }

  doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(60);
  const start = days[0] ? new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(days[0].date + 'T12:00:00')) : '';
  doc.text(clean(`${t('sheet.startDate')}: ${start}`), M, 283);
  doc.setFontSize(7); doc.setTextColor(140);
  doc.text(clean(t('sheet.footer')), M, 291);
}

function pad(rs: BPReading[]): (BPReading | null)[] { return [rs[0] ?? null, rs[1] ?? null, rs[2] ?? null]; }
