// PDF-eksport af ugentlig rapport (til deling med egen læge).
// Layoutet er forberedt til at blive tilpasset brugerens egen skabelon (se docs/PDF_TEMPLATE.md).
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { WeeklyReportData } from '@shared/report';
import type { Profile, Medication } from '@shared/types';
import { classifyBP } from '@shared/bp';
import type { BPReading } from '@shared/types';
import { drawHomeSheet } from './homeSheet';

type T = (k: string, p?: Record<string, string | number>) => string;
const clean = (s: string) => s.replace(/≥/g, '>=').replace(/≤/g, '<=').replace(/[–—]/g, '-').replace(/[^\x00-\xFF]/g, '');

export function buildReportPdf(r: WeeklyReportData, opts: { t: T; locale: string; profile: Profile | null; name: string | null; meds: Medication[]; summary: string | null; insightsText: string[]; sheet?: { readings: BPReading[]; weight: number | null } }) {
  const { t, locale } = opts;
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const W = doc.internal.pageSize.getWidth();
  const M = 16;
  const d = (k: string, o: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) => new Intl.DateTimeFormat(locale, o).format(new Date(k.length === 10 ? k + 'T12:00:00' : k));
  let y = 0;

  // Side 1: 3-dages måleskema (lægens skema)
  if (opts.sheet) {
    drawHomeSheet(doc, opts.sheet.readings, { t, locale, profile: opts.profile, name: opts.name, weight: opts.sheet.weight });
    doc.addPage();
  }

  // Header
  doc.setFillColor(88, 86, 214); doc.rect(0, 0, W, 30, 'F');
  doc.setFillColor(32, 196, 178); doc.rect(0, 28, W, 2, 'F');
  doc.setTextColor(255); doc.setFont('helvetica', 'bold'); doc.setFontSize(18);
  doc.text('PressureLife AI', M, 13);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
  doc.text(clean(t('report.pdfTitle')), M, 20);
  doc.text(clean(`${d(r.weekStart)} - ${d(r.weekEnd)}`), W - M, 13, { align: 'right' });
  doc.text(clean(`${t('report.generated')}: ${d(new Date().toISOString())}`), W - M, 20, { align: 'right' });
  y = 40;

  doc.setTextColor(20);
  const p = opts.profile;
  const facts = [
    opts.name ? `${t('profile.name')}: ${opts.name}` : null,
    p?.birth_year ? `${t('profile.age')}: ${new Date().getFullYear() - p.birth_year}` : null,
    p?.sex ? `${t('profile.sex')}: ${t(`sex.${p.sex}`)}` : null,
    p?.target_sys ? `${t('profile.bpTarget')}: ${p.target_sys}/${p.target_dia ?? '-'}${p.doctor_target ? ` (${t('report.doctorAgreed')})` : ''}` : null,
  ].filter(Boolean).join('   ·   ');
  doc.setFontSize(10); doc.text(clean(facts), M, y); y += 6;
  if (opts.meds.length) { doc.text(clean(`${t('nav.medications')}: ${opts.meds.map((m) => `${m.name} ${m.dose} (${m.times.join(', ')})`).join('; ')}`), M, y, { maxWidth: W - 2 * M }); y += 8; }

  const h = (s: string) => { if (y > 260) { doc.addPage(); y = 20; } doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(88, 86, 214); doc.text(clean(s), M, y); doc.setTextColor(20); doc.setFont('helvetica', 'normal'); doc.setFontSize(10); y += 3; };
  const bp = (s: { avgSys: number | null; avgDia: number | null }) => (s.avgSys ? `${s.avgSys}/${s.avgDia}` : '-');

  h(t('report.bp'));
  autoTable(doc, {
    startY: y, margin: { left: M, right: M }, theme: 'grid', styles: { fontSize: 9, cellPadding: 2 }, headStyles: { fillColor: [240, 240, 246], textColor: 20 },
    head: [[clean(t('report.col.metric')), clean(t('report.col.week')), clean(t('report.col.prev'))]],
    body: [
      [clean(t('report.avgBP')), bp(r.bp), bp(r.bpPrev)],
      [clean(t('period.morning')), bp(r.morning), '-'],
      [clean(t('period.evening')), bp(r.evening), '-'],
      [clean(t('stats.highest')), r.bp.max ? `${r.bp.max.systolic}/${r.bp.max.diastolic}` : '-', r.bpPrev.max ? `${r.bpPrev.max.systolic}/${r.bpPrev.max.diastolic}` : '-'],
      [clean(t('stats.lowest')), r.bp.min ? `${r.bp.min.systolic}/${r.bp.min.diastolic}` : '-', r.bpPrev.min ? `${r.bpPrev.min.systolic}/${r.bpPrev.min.diastolic}` : '-'],
      [clean(t('measure.pulse')), String(r.bp.avgPulse ?? '-'), String(r.bpPrev.avgPulse ?? '-')],
      [clean(t('stats.count')), String(r.bp.count), String(r.bpPrev.count)],
      [clean(t('report.weight')), r.weight.end != null ? `${r.weight.end} kg (${r.weight.change != null ? (r.weight.change > 0 ? '+' : '') + r.weight.change : '-'})` : '-', '-'],
      [clean(t('report.sleep')), r.sleep.avg != null ? `${r.sleep.avg} t` : '-', r.sleep.prevAvg != null ? `${r.sleep.prevAvg} t` : '-'],
      [clean(t('report.steps')), r.activity.avgSteps != null ? r.activity.avgSteps.toLocaleString(locale) : '-', '-'],
      [clean(t('report.exercise')), `${r.activity.exerciseMin} min`, `${r.activity.prevExerciseMin} min`],
      [clean(t('report.alcohol')), r.alcoholUnits != null ? String(r.alcoholUnits) : '-', '-'],
    ],
  });
  y = (doc as any).lastAutoTable.finalY + 8;

  // Seneste 3 dages målinger
  h(t('report.last3'));
  autoTable(doc, {
    startY: y, margin: { left: M, right: M }, theme: 'striped', styles: { fontSize: 9, cellPadding: 1.8 }, headStyles: { fillColor: [88, 86, 214] },
    head: [[clean(t('common.date')), clean(t('common.time')), clean(t('measure.periodLabel')), 'SYS', 'DIA', clean(t('measure.pulse')), clean(t('report.category')), clean(t('measure.note'))]],
    body: r.last3Days.map((x) => [
      clean(d(x.measured_at, { weekday: 'short', day: 'numeric', month: 'short' })),
      new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(new Date(x.measured_at)),
      clean(t(`period.${x.period}`)), String(x.systolic), String(x.diastolic), String(x.pulse ?? '-'),
      clean(t(`bp.cat.${classifyBP(x.systolic, x.diastolic)}`)), clean([x.note ?? '', ...x.symptoms.map((s) => t(`symptom.${s}`))].filter(Boolean).join(', ')),
    ]),
  });
  y = (doc as any).lastAutoTable.finalY + 8;

  const para = (title: string, lines: string[]) => {
    if (!lines.length) return;
    h(title); y += 2;
    for (const l of lines) {
      const wrapped = doc.splitTextToSize(clean(`• ${l}`), W - 2 * M);
      if (y + wrapped.length * 4.5 > 280) { doc.addPage(); y = 20; }
      doc.text(wrapped, M, y); y += wrapped.length * 4.5 + 1;
    }
    y += 4;
  };
  if (opts.summary) para(t('report.summary'), opts.summary.split(/\n+/).filter(Boolean));
  para(t('report.patterns'), opts.insightsText);
  para(t('report.wentWell'), r.wentWell.map((k) => t(k)));
  para(t('report.improve'), r.improve.map((k) => t(k)));
  para(t('report.nextWeek'), r.nextWeek.map((k) => t(k)));

  // Footer
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i); doc.setFontSize(7.5); doc.setTextColor(130);
    doc.text(doc.splitTextToSize(clean(t('report.pdfDisclaimer')), W - 2 * M - 20), M, 288);
    doc.text(`${i}/${pages}`, W - M, 288, { align: 'right' });
  }
  return doc;
}

export async function shareOrDownload(doc: jsPDF, filename: string) {
  const blob = doc.output('blob');
  const file = new File([blob], filename, { type: 'application/pdf' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: filename }); return; } catch (e) { if ((e as Error).name === 'AbortError') return; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; a.click();
}

export function buildHomeSheetPdf(readings: BPReading[], o: { t: T; locale: string; profile: Profile | null; name: string | null; weight: number | null }) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  drawHomeSheet(doc, readings, o);
  return doc;
}
