import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis, Line, LineChart, Bar, BarChart } from 'recharts';
import type { BPReading } from '@shared/types';
import { aggregateByDay } from '@shared/analysis';
import { useI18n } from '@/lib/i18n';
import { fmtDate } from '@/lib/format';
import { useTheme } from '@/lib/theme';

const SYS = '#FF6B6B', DIA = '#6E6BFF';

function TooltipBox({ active, payload, label, locale, unit }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="glass rounded-2xl px-3 py-2 text-[12px] border border-line/10 shadow-xl">
      <div className="text-muted mb-0.5">{fmtDate(label + 'T12:00:00', locale, { weekday: 'short', day: 'numeric', month: 'short' })}</div>
      {payload.map((p: any) => (
        <div key={p.dataKey} className="flex items-center gap-1.5 font-semibold tabular">
          <span className="h-2 w-2 rounded-full" style={{ background: p.color || p.stroke }} />{Math.round(p.value * 10) / 10} {unit ?? ''}
        </div>
      ))}
    </div>
  );
}

export function BPTrendChart({ readings, height = 220, target, compact }: { readings: BPReading[]; height?: number; target?: { sys: number; dia: number } | null; compact?: boolean }) {
  const { locale } = useI18n();
  const { dark } = useTheme();
  const data = aggregateByDay(readings).map((d) => ({ date: d.date, sys: Math.round(d.sys), dia: Math.round(d.dia) }));
  const grid = dark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
  const tick = { fill: dark ? '#8E8E9A' : '#70707C', fontSize: 11 };
  const vals = data.flatMap((d) => [d.sys, d.dia]);
  const min = Math.max(40, Math.floor((Math.min(...vals, 70) - 8) / 10) * 10);
  const max = Math.ceil((Math.max(...vals, 140) + 8) / 10) * 10;
  return (
    <div style={{ height }} className="-mx-2">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: compact ? -28 : -18, bottom: 0 }}>
          <defs>
            <linearGradient id="gSys" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={SYS} stopOpacity={0.35} /><stop offset="100%" stopColor={SYS} stopOpacity={0} /></linearGradient>
            <linearGradient id="gDia" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={DIA} stopOpacity={0.35} /><stop offset="100%" stopColor={DIA} stopOpacity={0} /></linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke={grid} />
          <XAxis dataKey="date" tick={tick} tickLine={false} axisLine={false} minTickGap={28}
            tickFormatter={(d) => fmtDate(d + 'T12:00:00', locale, { day: 'numeric', month: 'short' })} hide={compact} />
          <YAxis domain={[min, max]} tick={tick} tickLine={false} axisLine={false} width={44} />
          <Tooltip content={<TooltipBox locale={locale} unit="mmHg" />} cursor={{ stroke: grid, strokeWidth: 1 }} />
          <ReferenceLine y={135} stroke={SYS} strokeDasharray="4 4" strokeOpacity={0.5} />
          <ReferenceLine y={85} stroke={DIA} strokeDasharray="4 4" strokeOpacity={0.5} />
          {target && <ReferenceLine y={target.sys} stroke="#30D158" strokeDasharray="2 6" strokeOpacity={0.8} />}
          <Area type="monotone" dataKey="sys" stroke={SYS} strokeWidth={2.5} fill="url(#gSys)" animationDuration={1100} dot={data.length < 20 ? { r: 2.5, fill: SYS } : false} activeDot={{ r: 5 }} />
          <Area type="monotone" dataKey="dia" stroke={DIA} strokeWidth={2.5} fill="url(#gDia)" animationDuration={1300} dot={data.length < 20 ? { r: 2.5, fill: DIA } : false} activeDot={{ r: 5 }} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function MetricLine({ data, color = '#22D3B6', height = 120, unit, domain }: { data: { date: string; value: number }[]; color?: string; height?: number; unit?: string; domain?: [number | 'auto', number | 'auto'] }) {
  const { locale } = useI18n();
  const { dark } = useTheme();
  const tick = { fill: dark ? '#8E8E9A' : '#70707C', fontSize: 10 };
  return (
    <div style={{ height }} className="-mx-2">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 6, right: 8, left: -24, bottom: 0 }}>
          <XAxis dataKey="date" hide />
          <YAxis domain={domain ?? ['dataMin - 1', 'dataMax + 1']} tick={tick} tickLine={false} axisLine={false} width={40} />
          <Tooltip content={<TooltipBox locale={locale} unit={unit} />} cursor={false} />
          <Line type="monotone" dataKey="value" stroke={color} strokeWidth={2.5} dot={false} animationDuration={1100} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function MetricBars({ data, color = '#6E6BFF', height = 120, unit, goal }: { data: { date: string; value: number }[]; color?: string; height?: number; unit?: string; goal?: number }) {
  const { locale } = useI18n();
  const { dark } = useTheme();
  return (
    <div style={{ height }} className="-mx-2">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 6, right: 8, left: -24, bottom: 0 }}>
          <XAxis dataKey="date" hide />
          <YAxis tick={{ fill: dark ? '#8E8E9A' : '#70707C', fontSize: 10 }} tickLine={false} axisLine={false} width={40} />
          <Tooltip content={<TooltipBox locale={locale} unit={unit} />} cursor={{ fill: dark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)' }} />
          {goal != null && <ReferenceLine y={goal} stroke={color} strokeDasharray="4 4" strokeOpacity={0.6} />}
          <Bar dataKey="value" fill={color} radius={[6, 6, 6, 6]} animationDuration={900} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
