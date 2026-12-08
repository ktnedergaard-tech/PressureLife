import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, FileDown, Sparkles, ThumbsUp, Wrench, CalendarCheck, Share2 } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useI18n } from '@/lib/i18n';
import { useAuth } from '@/auth/AuthProvider';
import { useConsents, useMeds, useMetrics, useProfile, useReadings, useReports } from '@/data/hooks';
import { Button, PageHeader, SectionTitle, Spinner, Toggle } from '@/components/ui';
import { BPBadge } from '@/components/bp';
import { BPTrendChart } from '@/components/charts';
import { InsightCard, describeInsight } from '@/components/insights';
import { buildWeeklyReport } from '@shared/report';
import { addDays, dateKey, startOfWeekKey } from '@shared/dates';
import { requestWeeklyReport } from '@/lib/ai';
import { buildReportPdf, buildHomeSheetPdf, shareOrDownload } from '@/lib/pdf';
import { metricByDay } from '@shared/analysis';
import { fmtDate } from '@/lib/format';

export default function Report() {
  const { t, lang, locale } = useI18n();
  const { status, user } = useAuth();
  const qc = useQueryClient();
  const { profile } = useProfile();
  const { data: readings = [] } = useReadings();
  const { data: metrics = [] } = useMetrics();
  const { data: meds = [] } = useMeds();
  const { data: reports = [] } = useReports();
  const { data: consents = [] } = useConsents();
  const thisWeek = startOfWeekKey(dateKey(new Date()));
  const [week, setWeek] = useState(addDays(thisWeek, -7));
  const [busy, setBusy] = useState(false);
  const [includeName, setIncludeName] = useState(true);
  const aiOk = status === 'cloud' && consents.some((c) => c.kind === 'ai_processing' && c.granted);

  const r = useMemo(() => buildWeeklyReport(readings, metrics, week), [readings, metrics, week]);
  const stored = reports.find((x) => x.week_start === week);
  const weekReadings = readings.filter((x) => { const k = dateKey(x.measured_at); return k >= week && k <= r.weekEnd; });
  const patterns = r.insights.filter((i) => i.status === 'pattern');
  const localSummary = useMemo(() => {
    const parts: string[] = [];
    if (r.bp.avgSys) parts.push(t('report.local.bp', { sys: r.bp.avgSys, dia: r.bp.avgDia ?? 0, n: r.bp.count }));
    if (r.bp.avgSys && r.bpPrev.avgSys) parts.push(t('report.local.change', { d: `${r.bp.avgSys - r.bpPrev.avgSys > 0 ? '+' : ''}${r.bp.avgSys - r.bpPrev.avgSys}` }));
    if (r.weight.change != null) parts.push(t('report.local.weight', { d: `${r.weight.change > 0 ? '+' : ''}${r.weight.change}` }));
    if (r.sleep.avg != null) parts.push(t('report.local.sleep', { h: r.sleep.avg }));
    parts.push(t('report.local.exercise', { m: r.activity.exerciseMin }));
    return parts.join(' ');
  }, [r, t]);

  async function genAI() {
    setBusy(true);
    try { await requestWeeklyReport(week, lang); await qc.invalidateQueries({ predicate: (q) => q.queryKey[2] === 'weekly_reports' }); }
    catch { alert(t('coach.error')); }
    finally { setBusy(false); }
  }

  const latestWeight = (() => { const w = [...metricByDay(metrics, 'weight_kg')].sort((a, b) => a[0].localeCompare(b[0])); return w.length ? w[w.length - 1][1] : profile?.weight_kg ?? null; })();
  const pdfName = includeName ? profile?.display_name || user?.name || null : null;

  async function exportSheet() {
    const doc = buildHomeSheetPdf(readings, { t, locale, profile, name: pdfName, weight: latestWeight });
    await shareOrDownload(doc, `Blodtryksskema-${dateKey(new Date())}.pdf`);
  }

  async function exportPdf() {
    const doc = buildReportPdf(r, {
      sheet: { readings, weight: latestWeight },
      t, locale, profile, meds: meds.filter((m) => m.active),
      name: pdfName,
      summary: stored?.ai_summary ?? localSummary,
      insightsText: patterns.map((i) => { const d = describeInsight(i, t); return `${d.title}: ${d.text}${i.documented ? ` (${t('insight.documented')})` : ''}`; }),
    });
    await shareOrDownload(doc, `PressureLife-${week}.pdf`);
  }

  return (
    <div>
      <PageHeader title={t('nav.report')} subtitle={t('report.subtitle')} />
      <div className="card p-2 flex items-center justify-between">
        <button onClick={() => setWeek(addDays(week, -7))} className="h-10 w-10 rounded-xl grid place-items-center active:bg-elev"><ChevronLeft size={20} /></button>
        <div className="text-center"><div className="font-semibold text-[15px]">{fmtDate(week + 'T12:00:00', locale)} – {fmtDate(r.weekEnd + 'T12:00:00', locale)}</div><div className="text-[11px] text-muted">{week === thisWeek ? t('report.thisWeek') : week === addDays(thisWeek, -7) ? t('report.lastWeek') : ''}</div></div>
        <button disabled={week >= thisWeek} onClick={() => setWeek(addDays(week, 7))} className="h-10 w-10 rounded-xl grid place-items-center active:bg-elev disabled:opacity-30"><ChevronRight size={20} /></button>
      </div>

      <div className="card p-5 mt-3">
        <div className="flex justify-between items-end">
          <div><div className="label">{t('report.avgBP')}</div><div className="text-[40px] font-bold tabular tracking-tight leading-none mt-1">{r.bp.avgSys ?? '–'}/{r.bp.avgDia ?? '–'}</div><div className="mt-2"><BPBadge cat={r.bp.category} /></div></div>
          {r.bp.avgSys && r.bpPrev.avgSys && <div className="text-right"><div className="text-[11px] text-muted">{t('report.col.prev')}</div><div className="text-[17px] font-semibold tabular">{r.bpPrev.avgSys}/{r.bpPrev.avgDia}</div></div>}
        </div>
        {weekReadings.length > 1 && <div className="mt-3"><BPTrendChart readings={weekReadings} height={160} /></div>}
      </div>

      <div className="grid grid-cols-2 gap-3 mt-3">
        <Mini l={t('period.morning')} v={r.morning.avgSys ? `${r.morning.avgSys}/${r.morning.avgDia}` : '–'} />
        <Mini l={t('period.evening')} v={r.evening.avgSys ? `${r.evening.avgSys}/${r.evening.avgDia}` : '–'} />
        <Mini l={t('report.weight')} v={r.weight.end != null ? `${r.weight.end} kg` : '–'} s={r.weight.change != null ? `${r.weight.change > 0 ? '+' : ''}${r.weight.change} kg` : undefined} />
        <Mini l={t('report.sleep')} v={r.sleep.avg != null ? `${r.sleep.avg} ${t('unit.hours')}` : '–'} s={r.sleep.prevAvg != null ? `${t('report.col.prev')}: ${r.sleep.prevAvg}` : undefined} />
        <Mini l={t('report.steps')} v={r.activity.avgSteps != null ? r.activity.avgSteps.toLocaleString(locale) : '–'} />
        <Mini l={t('report.exercise')} v={`${r.activity.exerciseMin} min`} s={`${t('report.col.prev')}: ${r.activity.prevExerciseMin}`} />
      </div>

      <SectionTitle>{t('report.summary')}</SectionTitle>
      <div className="card p-4">
        {stored?.ai_summary ? <p className="text-[14px] leading-relaxed whitespace-pre-line"><Sparkles size={15} className="inline text-accent mr-1 -mt-0.5" />{stored.ai_summary}</p> : <p className="text-[14px] leading-relaxed">{localSummary}</p>}
        {aiOk && <Button variant="secondary" className="w-full mt-3 !py-2.5" disabled={busy} onClick={genAI}>{busy ? <Spinner /> : <><Sparkles size={16} />{stored?.ai_summary ? t('report.regenerate') : t('report.generateAI')}</>}</Button>}
      </div>

      <Block icon={<ThumbsUp size={16} />} color="#30D158" title={t('report.wentWell')} items={r.wentWell.map((k) => t(k))} empty={t('report.nothingYet')} />
      <Block icon={<Wrench size={16} />} color="#FF9F0A" title={t('report.improve')} items={r.improve.map((k) => t(k))} empty={t('report.nothingYet')} />
      <Block icon={<CalendarCheck size={16} />} color="#6E6BFF" title={t('report.nextWeek')} items={r.nextWeek.map((k) => t(k))} />

      {patterns.length > 0 && <><SectionTitle>{t('report.patterns')}</SectionTitle><div className="space-y-3">{patterns.map((i) => <InsightCard key={i.id} ins={i} compact />)}</div></>}

      <SectionTitle>{t('report.share')}</SectionTitle>
      <div className="card p-4">
        <div className="flex items-center justify-between mb-3"><span className="text-[14px]">{t('report.includeName')}</span><Toggle checked={includeName} onChange={setIncludeName} /></div>
        <Button className="w-full h-14" onClick={exportPdf}>{'share' in navigator ? <Share2 size={18} /> : <FileDown size={18} />}{t('report.exportPdf')}</Button>
        <Button variant="secondary" className="w-full mt-3" onClick={exportSheet}><FileDown size={18} />{t('report.exportSheet')}</Button>
        <p className="text-[12px] text-muted mt-2">{t('report.pdfHint')}</p>
      </div>
    </div>
  );
}

function Mini({ l, v, s }: { l: string; v: string; s?: string }) {
  return <div className="card p-3.5"><div className="text-[11px] text-muted font-semibold">{l}</div><div className="text-[18px] font-bold tabular mt-0.5">{v}</div>{s && <div className="text-[11px] text-muted">{s}</div>}</div>;
}
function Block({ icon, color, title, items, empty }: { icon: React.ReactNode; color: string; title: string; items: string[]; empty?: string }) {
  return (
    <div className="card p-4 mt-3">
      <div className="flex items-center gap-2 font-semibold text-[15px] mb-2" style={{ color }}>{icon}<span className="text-ink">{title}</span></div>
      {items.length ? <ul className="space-y-1.5">{items.map((i) => <li key={i} className="text-[14px] leading-snug flex gap-2"><span style={{ color }}>•</span>{i}</li>)}</ul> : <p className="text-[13px] text-muted">{empty}</p>}
    </div>
  );
}
