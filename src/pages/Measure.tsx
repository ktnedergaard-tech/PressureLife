import { useRef, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Camera, ImageUp, Plus, Trash2, Info, ScanLine, CheckCircle2, BookOpen, HeartPulse, ChevronRight } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { useAuth } from '@/auth/AuthProvider';
import { useMutate, useReadings } from '@/data/hooks';
import PulseMeasure from '@/components/PulseMeasure';
import { dateKey } from '@shared/dates';
import { Button, Card, Chips, PageHeader, Segmented, Spinner, Sheet, cx } from '@/components/ui';
import { BPBadge, SafetyAlert } from '@/components/bp';
import { fileToDataUrl } from '@/lib/image';
import { readBPImage } from '@/lib/ai';
import { photoTime } from '@/lib/photoTime';
import { periodForDate, RED_FLAG_SYMPTOMS, MILD_SYMPTOMS } from '@shared/bp';
import { round } from '@shared/stats';
import { fmtTime, fromLocalInput, toLocalInput, uid } from '@/lib/format';
import type { DayPeriod, Source } from '@shared/types';

interface Draft { systolic: number | null; diastolic: number | null; pulse: number | null; at: string; source: Source; conf: number | null }
const blank = (): Draft => ({ systolic: null, diastolic: null, pulse: null, at: toLocalInput(new Date()), source: 'manual', conf: null });

export default function Measure() {
  const { t, locale } = useI18n();
  const nav = useNavigate();
  const { status } = useAuth();
  const m = useMutate('bp_readings');
  const hm = useMutate('health_metrics');
  const [pulseOpen, setPulseOpen] = useState(false);
  const [pulseSaved, setPulseSaved] = useState<number | null>(null);
  const { data: readings = [] } = useReadings();
  const [mode, setMode] = useState<'camera' | 'upload' | 'manual'>('camera');
  const [draft, setDraft] = useState<Draft>(blank());
  const [session, setSession] = useState<Draft[]>([]);
  const [period, setPeriod] = useState<DayPeriod>(periodForDate(new Date()));
  const [stress, setStress] = useState<number | null>(null);
  const [symptoms, setSymptoms] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [image, setImage] = useState<string | null>(null);
  const [ocr, setOcr] = useState<'idle' | 'reading' | 'done' | 'failed' | 'offline'>('idle');
  const [ocrNote, setOcrNote] = useState('');
  const [dateWarn, setDateWarn] = useState<string | null>(null);
  const [saved, setSaved] = useState<{ sys: number; dia: number } | null>(null);
  const camRef = useRef<HTMLInputElement>(null);
  const upRef = useRef<HTMLInputElement>(null);

  const valid = (d: Draft) => d.systolic != null && d.diastolic != null && d.systolic >= 60 && d.systolic <= 300 && d.diastolic >= 30 && d.diastolic <= 200 && d.systolic > d.diastolic;
  const all = [...session, ...(valid(draft) ? [draft] : [])];
  const avg = all.length ? { sys: round(all.reduce((a, d) => a + d.systolic!, 0) / all.length), dia: round(all.reduce((a, d) => a + d.diastolic!, 0) / all.length), pulse: all.some((d) => d.pulse) ? round(all.filter((d) => d.pulse).reduce((a, d) => a + d.pulse!, 0) / all.filter((d) => d.pulse).length) : null } : null;

  async function onFile(f: File | undefined, src: Source) {
    if (!f) return;
    const url = await fileToDataUrl(f, 1600);
    setImage(url);
    if (status !== 'cloud') { setOcr('offline'); setDraft((d) => ({ ...d, source: src })); return; }
    setOcr('reading');
    try {
      const r = await readBPImage(url);
      if (r.systolic == null) { setOcr('failed'); setOcrNote(r.notes); setDraft((d) => ({ ...d, source: src })); return; }
      // Tidspunkt fra telefonen: kamera = nu; upload = hvornår billedet blev taget (EXIF / filens tid).
      // Blodtryksmålerens ur bruges ikke – det er ofte aldrig stillet.
      const at = src === 'camera' ? new Date() : await photoTime(f);
      setDateWarn(src === 'upload' && Date.now() - at.getTime() > 12 * 36e5 ? t('measure.photoTime', { when: `${at.toLocaleDateString(locale)} ${fmtTime(at, locale)}` }) : null);
      setDraft({ systolic: r.systolic, diastolic: r.diastolic, pulse: r.pulse, at: toLocalInput(at), source: src, conf: r.confidence });
      setPeriod(periodForDate(at));
      setOcr('done'); setOcrNote(r.notes);
    } catch {
      setOcr('failed');
      setDraft((d) => ({ ...d, source: src }));
    }
  }

  function addToSession() {
    if (!valid(draft)) return;
    setSession([...session, draft]);
    setDraft({ ...blank(), at: toLocalInput(new Date()) });
    setImage(null); setOcr('idle'); setDateWarn(null);
  }

  async function save() {
    if (!all.length || !avg) return;
    const sid = uid();
    // Databasen kræver unikt tidspunkt pr. kilde. Flere målinger i samme minut får derfor hvert sit sekund.
    const used = new Set(readings.filter((r) => !r.is_demo).map((r) => `${r.source}|${new Date(r.measured_at).getTime()}`));
    const times = all.map((d) => {
      let ms = new Date(fromLocalInput(d.at) ?? Date.now()).getTime();
      while (used.has(`${d.source}|${ms}`)) ms += 1000;
      used.add(`${d.source}|${ms}`);
      return new Date(ms).toISOString();
    });
    await m.insert.mutateAsync(all.map((d, i) => ({
      measured_at: times[i], systolic: d.systolic, diastolic: d.diastolic, pulse: d.pulse, period,
      session_id: sid, stress, symptoms, note: note.trim() || null, source: d.source, ocr_confidence: d.conf, is_demo: false,
    })));
    setSaved({ sys: avg.sys, dia: avg.dia });
  }

  return (
    <div>
      <PageHeader title={t('measure.title')} subtitle={t('measure.subtitle')} action={<Link to="/guide" className="chip"><BookOpen size={14} />{t('nav.guide')}</Link>} />

      <Segmented value={mode} onChange={setMode} options={[{ value: 'camera', label: t('measure.camera') }, { value: 'upload', label: t('measure.upload') }, { value: 'manual', label: t('measure.manual') }]} />
      <input ref={camRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { onFile(e.target.files?.[0], 'camera'); e.target.value = ''; }} />
      <input ref={upRef} type="file" accept="image/*" className="hidden" onChange={(e) => { onFile(e.target.files?.[0], 'upload'); e.target.value = ''; }} />

      {mode !== 'manual' && (
        <Card className="mt-4 !p-0 overflow-hidden">
          {image ? (
            <div className="relative">
              <img src={image} alt="" className="w-full max-h-72 object-contain bg-black" />
              {ocr === 'reading' && (
                <div className="absolute inset-0 bg-black/50 grid place-items-center text-white">
                  <motion.div className="absolute left-0 right-0 h-0.5 bg-accent2 shadow-[0_0_20px_4px_rgb(var(--accent2))]" animate={{ top: ['10%', '90%', '10%'] }} transition={{ duration: 2.2, repeat: Infinity }} />
                  <div className="flex items-center gap-2 font-semibold"><Spinner />{t('measure.reading')}</div>
                </div>
              )}
            </div>
          ) : (
            <button onClick={() => (mode === 'camera' ? camRef : upRef).current?.click()} className="w-full py-12 flex flex-col items-center gap-3 active:bg-elev/50">
              <div className="relative h-20 w-20 grid place-items-center">
                <span className="absolute inset-0 rounded-3xl bg-accent/20 animate-pulseRing" />
                <div className="relative h-20 w-20 rounded-3xl bg-gradient-to-br from-accent to-accent2 text-white grid place-items-center">{mode === 'camera' ? <Camera size={34} /> : <ImageUp size={34} />}</div>
              </div>
              <div className="font-semibold">{mode === 'camera' ? t('measure.takePhoto') : t('measure.chooseImage')}</div>
              <div className="text-[13px] text-muted px-8 text-center">{t('measure.photoHint')}</div>
            </button>
          )}
          {ocr !== 'idle' && ocr !== 'reading' && (
            <div className={cx('px-4 py-3 text-[13px] flex gap-2 items-start', ocr === 'done' ? 'text-[#30D158]' : 'text-orange-500')}>
              {ocr === 'done' ? <ScanLine size={16} className="shrink-0 mt-0.5" /> : <Info size={16} className="shrink-0 mt-0.5" />}
              <span>{t(`measure.ocr.${ocr}`)}{ocr === 'done' && draft.conf != null ? ` (${Math.round(draft.conf * 100)}%)` : ''}{ocrNote ? ` – ${ocrNote}` : ''}</span>
            </div>
          )}
          {dateWarn && <div className="px-4 pb-3 text-[13px] text-orange-500 flex gap-2"><Info size={16} className="shrink-0 mt-0.5" />{dateWarn}</div>}
          {image && <button onClick={() => (mode === 'camera' ? camRef : upRef).current?.click()} className="w-full py-3 text-accent text-[14px] font-semibold border-t border-line/[0.06]">{t('measure.retake')}</button>}
        </Card>
      )}

      {/* Værdier */}
      <Card className="mt-4">
        <div className="grid grid-cols-3 gap-2">
          {([['systolic', 'SYS', 'mmHg'], ['diastolic', 'DIA', 'mmHg'], ['pulse', t('measure.pulse'), 'bpm']] as const).map(([k, l, u]) => (
            <label key={k} className="rounded-2xl bg-elev/70 p-3 text-center block">
              <div className="label">{l}</div>
              <input type="number" inputMode="numeric" value={draft[k] ?? ''} placeholder="–"
                onChange={(e) => setDraft({ ...draft, [k]: e.target.value === '' ? null : Number(e.target.value) })}
                className="w-full bg-transparent text-center text-[38px] font-bold tabular tracking-tight outline-none placeholder:text-muted/30" />
              <div className="text-[11px] text-muted">{u}</div>
            </label>
          ))}
        </div>
        {draft.systolic != null && draft.diastolic != null && !valid(draft) && <p className="text-[13px] text-red-500 mt-2">{t('measure.invalid')}</p>}
        <div className="mt-4 grid grid-cols-1 gap-3">
          <input type="datetime-local" className="input" value={draft.at} onChange={(e) => { setDraft({ ...draft, at: e.target.value }); if (e.target.value) setPeriod(periodForDate(new Date(e.target.value))); }} />
          <Segmented value={period} onChange={setPeriod} options={(['morning', 'afternoon', 'evening', 'night'] as const).map((p) => ({ value: p, label: t(`period.${p}`) }))} />
        </div>
      </Card>

      {/* Session */}
      <Card className="mt-4">
        <div className="flex items-center justify-between">
          <div><div className="font-semibold">{t('measure.session')}</div><div className="text-[12px] text-muted">{t('measure.sessionHint')}</div></div>
          <Button variant="secondary" className="!py-2 !px-3 text-[13px] whitespace-nowrap shrink-0" disabled={!valid(draft)} onClick={addToSession}><Plus size={16} />{t('measure.addAnother')}</Button>
        </div>
        <AnimatePresence>
          {session.map((d, i) => (
            <motion.div key={i} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="flex items-center justify-between py-2 border-b border-line/[0.06] text-[14px] tabular">
              <span>#{i + 1} · {fmtTime(new Date(d.at), locale)}</span>
              <span className="font-semibold">{d.systolic}/{d.diastolic}{d.pulse ? ` · ${d.pulse} bpm` : ''}</span>
              <button onClick={() => setSession(session.filter((_, j) => j !== i))} className="text-red-500 p-1"><Trash2 size={15} /></button>
            </motion.div>
          ))}
        </AnimatePresence>
        {avg && all.length > 1 && (
          <div className="mt-3 flex items-center justify-between rounded-2xl bg-accent/8 bg-accent/10 px-4 py-3">
            <span className="text-[13px] font-semibold">{t('measure.sessionAvg', { n: all.length })}</span>
            <span className="text-[18px] font-bold tabular">{avg.sys}/{avg.dia}</span>
          </div>
        )}
      </Card>

      {/* Kontekst */}
      <Card className="mt-4">
        <div className="font-semibold mb-2">{t('measure.stress')}</div>
        <Segmented value={stress ?? 0} onChange={(v) => setStress(v || null)} options={[{ value: 0, label: '–' }, ...[1, 2, 3, 4, 5].map((v) => ({ value: v, label: String(v) }))]} />
        <div className="flex justify-between text-[11px] text-muted mt-1 px-1"><span>{t('measure.stressLow')}</span><span>{t('measure.stressHigh')}</span></div>
        <div className="font-semibold mt-5 mb-2">{t('measure.symptoms')}</div>
        <Chips multi value={symptoms} onChange={setSymptoms} options={MILD_SYMPTOMS.map((s) => ({ value: s, label: t(`symptom.${s}`) }))} />
        <div className="text-[12px] font-semibold text-red-500 mt-4 mb-2">{t('measure.redFlags')}</div>
        <Chips multi value={symptoms} onChange={setSymptoms} options={RED_FLAG_SYMPTOMS.map((s) => ({ value: s, label: t(`symptom.${s}`) }))} />
        <textarea className="input mt-5 min-h-[80px]" placeholder={t('measure.notePlaceholder')} value={note} onChange={(e) => setNote(e.target.value)} />
      </Card>

      {avg && <div className="mt-4"><SafetyAlert sys={avg.sys} dia={avg.dia} pulse={avg.pulse} symptoms={symptoms} /></div>}

      <Button className="w-full h-14 mt-5" disabled={!all.length || m.insert.isPending} onClick={save}>
        {m.insert.isPending ? <Spinner /> : all.length > 1 ? t('measure.saveN', { n: all.length }) : t('measure.save')}
      </Button>

      <button className="card mt-4 w-full p-4 flex items-center gap-3 text-left" onClick={() => setPulseOpen(true)}>
        <div className="h-10 w-10 shrink-0 rounded-xl grid place-items-center bg-[#FF375F]/10 text-[#FF375F]"><HeartPulse size={20} /></div>
        <div className="flex-1">
          <div className="text-[15px] font-semibold">{t('pulse.cta')}</div>
          <div className="text-[12px] text-muted">{pulseSaved ? `${t('pulse.saved')}: ${pulseSaved} bpm` : t('pulse.ctaSub')}</div>
        </div>
        <ChevronRight size={18} className="text-muted" />
      </button>
      <PulseMeasure open={pulseOpen} onClose={() => setPulseOpen(false)} onResult={async (bpm) => {
        await hm.upsert.mutateAsync({ rows: [{ date: dateKey(new Date()), type: 'resting_hr', value: bpm, source: 'camera', is_demo: false }], onConflict: 'user_id,date,type,source' });
        setPulseSaved(bpm);
      }} />

      <Sheet open={!!saved} onClose={() => nav('/')} title={t('measure.saved')}>
        {saved && (
          <div className="text-center pb-2">
            <CheckCircle2 size={56} className="mx-auto text-[#30D158]" />
            <div className="text-[48px] font-bold tabular mt-3">{saved.sys}/{saved.dia}</div>
            <div className="mt-2"><BPBadge sys={saved.sys} dia={saved.dia} /></div>
            <p className="text-[14px] text-muted mt-4 px-4">{t('measure.savedText')}</p>
            <div className="mt-4 text-left"><SafetyAlert sys={saved.sys} dia={saved.dia} pulse={avg?.pulse ?? null} symptoms={symptoms} /></div>
            <div className="grid grid-cols-2 gap-3 mt-6">
              <Button variant="secondary" onClick={() => { setSaved(null); setSession([]); setDraft(blank()); setSymptoms([]); setNote(''); setStress(null); setImage(null); setOcr('idle'); }}>{t('measure.newMeasurement')}</Button>
              <Button onClick={() => nav('/')}>{t('nav.home')}</Button>
            </div>
          </div>
        )}
      </Sheet>
    </div>
  );
}
