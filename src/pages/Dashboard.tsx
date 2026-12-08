import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Heart, Moon, Footprints, Scale, Activity, ChevronRight, Sparkles, ClipboardList, Plus, TrendingDown, TrendingUp, Minus } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { useGoals, useMedLogs, useMeds, useMetrics, useProfile, useReadings } from '@/data/hooks';
import { Card, Ring, SectionTitle, Bar, Empty } from '@/components/ui';
import { BPBadge, BPScale, SafetyAlert } from '@/components/bp';
import { BPTrendChart, MetricLine } from '@/components/charts';
import { InsightCard } from '@/components/insights';
import { PlanList } from '@/components/PlanList';
import { summarize, filterSince, computeInsights, metricByDay } from '@shared/analysis';
import { progressScore } from '@shared/score';
import { mean, round } from '@shared/stats';
import { addDays, dateKey } from '@shared/dates';
import { fmtDate, fmtNum, fmtTime } from '@/lib/format';
import { useTodayPlan } from '@/lib/usePlan';
import { goalCurrent, goalProgress } from '@/lib/goals';

export default function Dashboard() {
  const { t, locale } = useI18n();
  const nav = useNavigate();
  const { profile } = useProfile();
  const { data: readings = [], isLoading } = useReadings();
  const { data: metrics = [] } = useMetrics();
  const { data: meds = [] } = useMeds();
  const { data: logs = [] } = useMedLogs();
  const { data: goals = [] } = useGoals();
  const plan = useTodayPlan();

  const latest = readings[readings.length - 1];
  const r30 = useMemo(() => filterSince(readings, 30), [readings]);
  const s30 = summarize(r30);
  const s7 = summarize(filterSince(readings, 7));
  const prev7 = summarize(readings.filter((r) => { const a = Date.now() - new Date(r.measured_at).getTime(); return a >= 7 * 864e5 && a < 14 * 864e5; }));
  const score = useMemo(() => progressScore(profile, readings, metrics, meds, logs), [profile, readings, metrics, meds, logs]);
  const insights = useMemo(() => computeInsights(readings, metrics).filter((i) => i.status === 'pattern').slice(0, 2), [readings, metrics]);

  const today = dateKey(new Date());
  const series = (type: Parameters<typeof metricByDay>[1], days: number) =>
    [...metricByDay(metrics, type)].filter(([d]) => d > addDays(today, -days)).sort((a, b) => a[0].localeCompare(b[0])).map(([date, value]) => ({ date, value }));
  const weight = series('weight_kg', 60);
  const sleep = series('sleep_hours', 7);
  const steps = series('steps', 7);
  const rhr = series('resting_hr', 14);
  const latestRecent = latest && Date.now() - new Date(latest.measured_at).getTime() < 24 * 3600e3;
  const hour = new Date().getHours();
  const greet = hour < 10 ? 'dash.goodMorning' : hour < 17 ? 'dash.goodDay' : 'dash.goodEvening';
  const delta = s7.avgSys != null && prev7.avgSys != null ? s7.avgSys - prev7.avgSys : null;

  return (
    <div>
      <div className="mt-2 mb-5">
        <div className="label">{fmtDate(new Date(), locale, { weekday: 'long', day: 'numeric', month: 'long' })}</div>
        <h1 className="text-[30px] font-bold tracking-tight leading-tight mt-1">{t(greet)}{profile?.display_name ? `, ${profile.display_name.split(' ')[0]}` : ''}</h1>
      </div>

      {latestRecent && <div className="mb-4"><SafetyAlert sys={latest.systolic} dia={latest.diastolic} pulse={latest.pulse} symptoms={latest.symptoms} /></div>}

      {/* HERO: seneste måling */}
      {latest ? (
        <Card className="relative overflow-hidden" onClick={() => nav('/history')}>
          <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-accent/15 blur-3xl" />
          <div className="flex items-center justify-between">
            <div className="label">{t('dash.latest')}</div>
            <div className="text-[12px] text-muted">{fmtDate(latest.measured_at, locale)} · {fmtTime(latest.measured_at, locale)}</div>
          </div>
          <div className="flex items-end gap-3 mt-2">
            <div className="text-[64px] leading-none font-bold tracking-tighter tabular">{latest.systolic}<span className="text-muted/50 font-light">/</span>{latest.diastolic}</div>
            <div className="pb-2 text-muted text-[13px]">mmHg</div>
          </div>
          <div className="flex items-center gap-3 mt-3">
            <BPBadge sys={latest.systolic} dia={latest.diastolic} />
            {latest.pulse && <span className="inline-flex items-center gap-1 text-[13px] text-muted tabular"><Heart size={14} className="text-[#FF375F]" fill="#FF375F" />{latest.pulse} bpm</span>}
          </div>
          <div className="mt-4"><BPScale sys={latest.systolic} dia={latest.diastolic} /></div>
        </Card>
      ) : !isLoading && (
        <Empty icon={<Activity />} title={t('dash.noReadings')} text={t('dash.noReadingsText')} action={<Link to="/measure" className="btn-primary"><Plus size={18} />{t('nav.measure')}</Link>} />
      )}

      {/* Score + gennemsnit */}
      <div className="grid grid-cols-2 gap-3 mt-3">
        <Card delay={0.05} className="flex flex-col items-center !p-4" onClick={() => nav('/goals')}>
          <Ring value={(score.score ?? 0) / 100} size={110}>
            <div><div className="text-[30px] font-bold tabular leading-none">{score.score ?? '–'}</div><div className="text-[10px] text-muted mt-1">/ 100</div></div>
          </Ring>
          <div className="text-[13px] font-semibold mt-2">{t('score.title')}</div>
          <div className="text-[10px] text-muted text-center leading-tight mt-0.5">{t('score.disclaimerShort')}</div>
        </Card>
        <Card delay={0.08} className="!p-4 flex flex-col">
          <div className="label">{t('dash.avg7')}</div>
          <div className="text-[34px] font-bold tabular tracking-tight mt-1 leading-none">{s7.avgSys ?? '–'}<span className="text-muted/50 font-light">/</span>{s7.avgDia ?? '–'}</div>
          <div className="mt-2"><BPBadge cat={s7.category} /></div>
          {delta != null && (
            <div className="mt-auto pt-3 flex items-center gap-1 text-[12px] font-semibold" style={{ color: delta <= -1 ? '#30D158' : delta >= 1 ? '#FF9F0A' : undefined }}>
              {delta <= -1 ? <TrendingDown size={14} /> : delta >= 1 ? <TrendingUp size={14} /> : <Minus size={14} />}
              {delta > 0 ? '+' : ''}{round(delta)} {t('dash.vsLastWeek')}
            </div>
          )}
        </Card>
      </div>

      {/* 30 dage */}
      <SectionTitle action={<Link to="/history" className="text-accent text-[14px] font-semibold">{t('common.seeAll')}</Link>}>{t('dash.last30')}</SectionTitle>
      <Card delay={0.1}>
        <div className="flex justify-between items-start">
          <div>
            <div className="text-[13px] text-muted">{t('stats.average')}</div>
            <div className="text-[22px] font-bold tabular">{s30.avgSys ?? '–'}/{s30.avgDia ?? '–'} <span className="text-[13px] text-muted font-normal">mmHg</span></div>
          </div>
          <div className="text-right text-[12px] text-muted tabular leading-relaxed">
            <div>{t('stats.highest')}: <b className="text-ink">{s30.max ? `${s30.max.systolic}/${s30.max.diastolic}` : '–'}</b></div>
            <div>{t('stats.lowest')}: <b className="text-ink">{s30.min ? `${s30.min.systolic}/${s30.min.diastolic}` : '–'}</b></div>
          </div>
        </div>
        {r30.length > 1 ? <BPTrendChart readings={r30} height={170} target={profile?.target_sys ? { sys: profile.target_sys, dia: profile.target_dia ?? 85 } : null} /> : <div className="h-24 grid place-items-center text-muted text-[13px]">{t('common.noData')}</div>}
        <div className="flex gap-4 text-[11px] text-muted mt-1"><span className="flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-[#FF6B6B]" />SYS</span><span className="flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-[#6E6BFF]" />DIA</span><span>- - {t('chart.homeThreshold')}</span></div>
      </Card>

      {/* Sundhedsdata */}
      <SectionTitle action={<Link to="/checkin" className="text-accent text-[14px] font-semibold">{t('checkin.cta')}</Link>}>{t('dash.health')}</SectionTitle>
      <div className="grid grid-cols-2 gap-3">
        <Tile icon={<Heart size={16} />} color="#FF375F" label={t('metric.resting_hr')} value={rhr.length ? fmtNum(rhr[rhr.length - 1].value, locale) : profile?.resting_hr ?? '–'} unit="bpm" />
        <Tile icon={<Moon size={16} />} color="#5E5CE6" label={t('dash.sleep7')} value={sleep.length ? fmtNum(mean(sleep.map((s) => s.value)), locale, 1) : '–'} unit={t('unit.hours')} />
        <Tile icon={<Footprints size={16} />} color="#30D158" label={t('dash.stepsToday')} value={steps.find((s) => s.date === today) ? fmtNum(steps.find((s) => s.date === today)!.value, locale) : '–'} unit=""
          sub={steps.length ? `${t('stats.avg')} ${fmtNum(mean(steps.map((s) => s.value)), locale)}` : undefined} />
        <Tile icon={<Scale size={16} />} color="#FFD60A" label={t('metric.weight_kg')} value={weight.length ? fmtNum(weight[weight.length - 1].value, locale, 1) : profile?.weight_kg ?? '–'} unit="kg"
          sub={weight.length > 1 ? `${weight[weight.length - 1].value - weight[0].value > 0 ? '+' : ''}${fmtNum(weight[weight.length - 1].value - weight[0].value, locale, 1)} kg / 60 d` : undefined} />
      </div>
      {weight.length > 2 && <Card className="mt-3 !pb-2" delay={0.12}><div className="label mb-1">{t('dash.weightTrend')}</div><MetricLine data={weight} color="#FFD60A" unit="kg" height={90} /></Card>}

      {/* Dagens plan */}
      <SectionTitle action={<Link to="/plan" className="text-accent text-[14px] font-semibold">{t('common.seeAll')}</Link>}>{t('dash.todayPlan')}</SectionTitle>
      {plan.aiNote && <div className="card p-4 mb-3 flex gap-3"><Sparkles size={18} className="text-accent shrink-0 mt-0.5" /><p className="text-[14px] leading-snug">{plan.aiNote}</p></div>}
      <PlanList items={plan.items} onToggle={plan.toggle} limit={4} />

      {/* Mål */}
      {goals.filter((g) => g.status === 'active').length > 0 && (
        <>
          <SectionTitle action={<Link to="/goals" className="text-accent text-[14px] font-semibold">{t('common.seeAll')}</Link>}>{t('dash.goals')}</SectionTitle>
          <div className="card p-0 divide-y divide-line/[0.06]">
            {goals.filter((g) => g.status === 'active').slice(0, 3).map((g) => {
              const cur = goalCurrent(g, readings, metrics);
              const pr = goalProgress(g, cur);
              return (
                <Link to="/goals" key={g.id} className="block px-4 py-3.5">
                  <div className="flex justify-between text-[14px] mb-2"><span className="font-medium">{g.title}</span><span className="text-muted tabular">{pr != null ? `${Math.round(pr * 100)}%` : '–'}</span></div>
                  <Bar value={pr ?? 0} />
                </Link>
              );
            })}
          </div>
        </>
      )}

      {/* AI-observationer */}
      <SectionTitle action={<Link to="/coach" className="text-accent text-[14px] font-semibold">{t('nav.coach')}</Link>}>{t('dash.observations')}</SectionTitle>
      {insights.length ? <div className="space-y-3">{insights.map((i) => <InsightCard key={i.id} ins={i} compact />)}</div>
        : <div className="card p-4 text-[14px] text-muted">{t('dash.noObservations')}</div>}

      <div className="grid grid-cols-2 gap-3 mt-6">
        <Link to="/report" className="card p-4 flex items-center gap-3"><ClipboardList className="text-accent" size={20} /><span className="text-[14px] font-semibold flex-1">{t('nav.report')}</span><ChevronRight size={16} className="text-muted" /></Link>
        <Link to="/guide" className="card p-4 flex items-center gap-3"><Activity className="text-accent" size={20} /><span className="text-[14px] font-semibold flex-1">{t('nav.guide')}</span><ChevronRight size={16} className="text-muted" /></Link>
      </div>
      <p className="text-[11px] text-muted text-center mt-6 px-4 leading-snug">{t('common.medicalDisclaimer')}</p>
    </div>
  );
}

function Tile({ icon, color, label, value, unit, sub }: { icon: React.ReactNode; color: string; label: string; value: React.ReactNode; unit: string; sub?: string }) {
  return (
    <div className="card p-4">
      <div className="flex items-center gap-1.5 text-[12px] font-semibold" style={{ color }}>{icon}<span className="text-muted">{label}</span></div>
      <div className="mt-2 text-[26px] font-bold tabular tracking-tight leading-none">{value}<span className="text-[13px] text-muted font-medium ml-1">{unit}</span></div>
      {sub && <div className="text-[11px] text-muted mt-1.5 tabular">{sub}</div>}
    </div>
  );
}
