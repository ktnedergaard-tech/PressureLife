import { useMemo, useRef, useState } from 'react';
import { Camera, ImageUp, Plus, Trash2, Sparkles, Ruler, Info, Pencil } from 'lucide-react';
import { motion } from 'framer-motion';
import { useI18n } from '@/lib/i18n';
import { useAuth } from '@/auth/AuthProvider';
import { useConsents, useMeals, useMutate } from '@/data/hooks';
import { Button, Field, PageHeader, SectionTitle, Sheet, Spinner, Empty, Bar, cx } from '@/components/ui';
import { fileToDataUrl } from '@/lib/image';
import { analyzeMeal } from '@/lib/ai';
import { fmtTime, fromLocalInput, toLocalInput } from '@/lib/format';
import { dateKey } from '@shared/dates';
import type { Meal, MealItem } from '@shared/types';

type Draft = Omit<Meal, 'id' | 'is_demo' | 'user_id'> & { id?: string };
const REFS = ['auto', 'plate', 'fork', 'card', 'hand', 'can'] as const;

const totals = (items: MealItem[]) => ({
  kcal: Math.round(items.reduce((a, i) => a + (i.kcal || 0), 0)),
  protein_g: Math.round(items.reduce((a, i) => a + (i.protein_g || 0), 0) * 10) / 10,
  carbs_g: Math.round(items.reduce((a, i) => a + (i.carbs_g || 0), 0) * 10) / 10,
  fat_g: Math.round(items.reduce((a, i) => a + (i.fat_g || 0), 0) * 10) / 10,
  sodium_mg: items.some((i) => i.sodium_mg != null) ? Math.round(items.reduce((a, i) => a + (i.sodium_mg || 0), 0)) : null,
});

export default function Nutrition() {
  const { t, lang, locale } = useI18n();
  const { status } = useAuth();
  const { data: meals = [] } = useMeals();
  const { data: consents = [] } = useConsents();
  const mm = useMutate('meals');
  const [day, setDay] = useState(dateKey(new Date()));
  const [draft, setDraft] = useState<Draft | null>(null);
  const [image, setImage] = useState<string | null>(null);
  const [ref, setRef] = useState<(typeof REFS)[number]>('auto');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [autoSaved, setAutoSaved] = useState(false);
  const cam = useRef<HTMLInputElement>(null), up = useRef<HTMLInputElement>(null);
  const aiOk = status === 'cloud' && consents.some((c) => c.kind === 'ai_processing' && c.granted);

  const todays = meals.filter((m) => dateKey(m.eaten_at) === day);
  const sum = useMemo(() => totals(todays.flatMap((m) => m.items)), [todays]);
  const sodiumG = sum.sodium_mg != null ? (sum.sodium_mg * 2.5) / 1000 : null; // salt (g) ≈ natrium × 2,5

  // Nyt måltid: dagen der vises (i dag som standard) med klokkeslættet nu.
  const defaultAt = () => { const n = new Date(); if (day === dateKey(n)) return n.toISOString(); const [y, mo, d] = day.split('-').map(Number); return new Date(y, mo - 1, d, n.getHours(), n.getMinutes()).toISOString(); };
  const blank = (): Draft => ({ eaten_at: defaultAt(), meal_type: guessType(), title: '', items: [], kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0, sodium_mg: null, bp_friendly_score: null, ai_notes: null, scale_reference: null, confidence: null });

  async function onFile(f?: File) {
    if (!f) return;
    setErr(null);
    const url = await fileToDataUrl(f, 1400);
    setImage(url);
    const d = blank();
    setDraft(d); setAutoSaved(false);
    if (!aiOk) return;
    setBusy(true);
    try {
      const r = await analyzeMeal(url, lang, ref === 'auto' ? undefined : t(`meal.ref.${ref}`));
      const analyzed: Draft = { ...d, title: r.title || t(`meal.type.${d.meal_type}`), items: r.items, ...totals(r.items), bp_friendly_score: r.bp_friendly_score, ai_notes: r.notes, scale_reference: r.scale_reference, confidence: r.confidence };
      // Gemmes med det samme på dagen, så kalorierne tælles med, selv om arket lukkes uden at trykke Gem.
      const [savedRow] = await mm.insert.mutateAsync([{ ...analyzed, is_demo: false }]) as { id: string }[];
      setDraft({ ...analyzed, id: savedRow?.id });
      setDay(dateKey(analyzed.eaten_at));
      setAutoSaved(true);
    } catch { setErr(t('meal.aiFailed')); }
    finally { setBusy(false); }
  }

  async function save() {
    if (!draft) return;
    const row = { ...draft, ...totals(draft.items), title: draft.title.trim() || t(`meal.type.${draft.meal_type}`) };
    const { id, ...rest } = row;
    if (id) await mm.update.mutateAsync({ id, patch: rest });
    else await mm.insert.mutateAsync([{ ...rest, is_demo: false }]);
    setDay(dateKey(row.eaten_at));
    setDraft(null); setImage(null); setAutoSaved(false);
  }

  return (
    <div>
      <PageHeader title={t('nav.nutrition')} subtitle={t('meal.subtitle')} />
      <input ref={cam} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
      <input ref={up} type="file" accept="image/*" className="hidden" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />

      <div className="card p-5 relative overflow-hidden">
        <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-accent2/20 blur-3xl" />
        <div className="flex items-center gap-2 font-semibold"><Sparkles size={18} className="text-accent" />{t('meal.aiTitle')}</div>
        <p className="text-[13px] text-muted mt-1 leading-snug">{aiOk ? t('meal.aiText') : t('meal.aiOffline')}</p>
        <div className="mt-3">
          <div className="text-[12px] font-semibold text-muted mb-1.5 flex items-center gap-1"><Ruler size={12} />{t('meal.reference')}</div>
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar">{REFS.map((r) => <button key={r} onClick={() => setRef(r)} className={cx('chip shrink-0 !text-[12px]', ref === r && 'chip-on')}>{t(`meal.ref.${r}`)}</button>)}</div>
        </div>
        <div className="grid grid-cols-3 gap-2 mt-4">
          <Button className="!px-2" onClick={() => cam.current?.click()}><Camera size={17} />{t('measure.camera')}</Button>
          <Button variant="secondary" className="!px-2" onClick={() => up.current?.click()}><ImageUp size={17} />{t('measure.upload')}</Button>
          <Button variant="secondary" className="!px-2" onClick={() => { setImage(null); setDraft(blank()); }}><Pencil size={17} />{t('measure.manual')}</Button>
        </div>
      </div>

      <div className="flex items-center gap-2 mt-6">
        <input type="date" className="input !py-2.5" value={day} max={dateKey(new Date())} onChange={(e) => setDay(e.target.value)} />
      </div>
      <div className="grid grid-cols-4 gap-2 mt-3">
        {[['kcal', sum.kcal, ''], [t('meal.protein'), sum.protein_g, 'g'], [t('meal.carbs'), sum.carbs_g, 'g'], [t('meal.fat'), sum.fat_g, 'g']].map(([l, v, u]) => (
          <div key={String(l)} className="card p-3 text-center"><div className="text-[11px] text-muted font-semibold">{l}</div><div className="text-[18px] font-bold tabular mt-0.5">{(v as number).toLocaleString(locale)}<span className="text-[11px] text-muted">{u}</span></div></div>
        ))}
      </div>
      {sodiumG != null && (
        <div className="card p-4 mt-3">
          <div className="flex justify-between text-[13px] mb-2"><span className="font-semibold">{t('meal.salt')}</span><span className="tabular">{sodiumG.toFixed(1)} / 5 g</span></div>
          <Bar value={sodiumG / 5} color={sodiumG > 5 ? '#FF453A' : sodiumG > 3.5 ? '#FF9F0A' : '#30D158'} />
          <p className="text-[11px] text-muted mt-1.5">{t('meal.saltHint')}</p>
        </div>
      )}

      <SectionTitle>{t('meal.meals')}</SectionTitle>
      {todays.length === 0 ? <Empty icon={<Plus />} title={t('meal.none')} /> : (
        <div className="space-y-3">
          {todays.map((m) => (
            <button key={m.id} onClick={() => { setImage(null); setDraft(m); }} className="card p-4 w-full text-left">
              <div className="flex justify-between items-start gap-3">
                <div className="min-w-0">
                  <div className="text-[11px] label">{t(`meal.type.${m.meal_type}`)} · {fmtTime(m.eaten_at, locale)}{m.is_demo ? ` · ${t('demo.tag')}` : ''}</div>
                  <div className="font-semibold mt-0.5 truncate">{m.title}</div>
                  <div className="text-[12px] text-muted tabular mt-0.5">{Math.round(m.kcal)} kcal · P {m.protein_g} · K {m.carbs_g} · F {m.fat_g}</div>
                </div>
                {m.bp_friendly_score != null && <ScorePill s={m.bp_friendly_score} />}
              </div>
              {m.ai_notes && <p className="text-[13px] text-ink/70 mt-2 leading-snug">{m.ai_notes}</p>}
            </button>
          ))}
        </div>
      )}

      <Sheet open={!!draft} onClose={() => { setDraft(null); setImage(null); }} title={draft?.id ? t('meal.edit') : t('meal.new')}>
        {draft && (
          <>
            {image && (
              <div className="relative rounded-3xl overflow-hidden mb-4">
                <img src={image} alt="" className="w-full max-h-64 object-cover" />
                {busy && <div className="absolute inset-0 bg-black/50 grid place-items-center text-white font-semibold"><motion.div className="absolute left-0 right-0 h-0.5 bg-accent2 shadow-[0_0_20px_4px_rgb(var(--accent2))]" animate={{ top: ['10%', '90%', '10%'] }} transition={{ duration: 2.2, repeat: Infinity }} /><span className="flex items-center gap-2"><Spinner />{t('meal.analyzing')}</span></div>}
              </div>
            )}
            {err && <p className="text-[13px] text-orange-500 mb-3">{err}</p>}
            {autoSaved && <p className="text-[13px] text-emerald-600 mb-3">{t('meal.autoSaved')}</p>}
            {draft.ai_notes && (
              <div className="rounded-2xl bg-accent/10 p-3 mb-4 text-[13px] leading-snug flex gap-2"><Sparkles size={15} className="text-accent shrink-0 mt-0.5" /><div>{draft.ai_notes}{draft.scale_reference && <div className="text-muted mt-1">{t('meal.scaleUsed')}: {draft.scale_reference}{draft.confidence != null ? ` · ${t('meal.confidence')} ${Math.round(draft.confidence * 100)}%` : ''}</div>}</div></div>
            )}
            <Field label={t('meal.title')}><input className="input" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t('meal.typeLabel')}>
                <select className="input" value={draft.meal_type} onChange={(e) => setDraft({ ...draft, meal_type: e.target.value as Meal['meal_type'] })}>
                  {(['breakfast', 'lunch', 'dinner', 'snack'] as const).map((k) => <option key={k} value={k}>{t(`meal.type.${k}`)}</option>)}
                </select>
              </Field>
              <Field label={t('common.time')}><input type="datetime-local" className="input" value={toLocalInput(new Date(draft.eaten_at))} onChange={(e) => { const iso = fromLocalInput(e.target.value); if (iso) setDraft({ ...draft, eaten_at: iso }); }} /></Field>
            </div>
            <div className="label mb-2 px-1">{t('meal.items')}</div>
            <div className="space-y-2 mb-3">
              {draft.items.map((it, i) => (
                <div key={i} className="rounded-2xl bg-elev/60 p-3">
                  <div className="flex gap-2 mb-2">
                    <input className="input !py-2" value={it.name} placeholder={t('meal.itemName')} onChange={(e) => setDraft({ ...draft, items: draft.items.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })} />
                    <button onClick={() => setDraft({ ...draft, items: draft.items.filter((_, j) => j !== i) })} className="h-10 w-10 shrink-0 rounded-xl bg-red-500/10 text-red-500 grid place-items-center"><Trash2 size={15} /></button>
                  </div>
                  <div className="grid grid-cols-6 gap-1.5">
                    {(['grams', 'kcal', 'protein_g', 'carbs_g', 'fat_g', 'sodium_mg'] as const).map((k) => (
                      <label key={k} className="text-center"><div className="text-[9px] text-muted font-semibold uppercase">{t(`meal.f.${k}`)}</div>
                        <input type="number" inputMode="decimal" className="w-full rounded-lg bg-card text-center text-[13px] py-1.5 tabular outline-none" value={it[k] ?? ''}
                          onChange={(e) => {
                            const val = e.target.value === '' ? 0 : Number(e.target.value);
                            setDraft({ ...draft, items: draft.items.map((x, j) => {
                              if (j !== i) return x;
                              if (k === 'grams' && x.grams > 0) { const f = val / x.grams; return { ...x, grams: val, kcal: r1(x.kcal * f), protein_g: r1(x.protein_g * f), carbs_g: r1(x.carbs_g * f), fat_g: r1(x.fat_g * f), sodium_mg: x.sodium_mg != null ? r1(x.sodium_mg * f) : undefined }; }
                              return { ...x, [k]: val };
                            }) });
                          }} />
                      </label>
                    ))}
                  </div>
                </div>
              ))}
              <Button variant="secondary" className="w-full !py-2.5" onClick={() => setDraft({ ...draft, items: [...draft.items, { name: '', grams: 100, kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0, sodium_mg: 0 }] })}><Plus size={16} />{t('meal.addItem')}</Button>
            </div>
            <div className="rounded-2xl bg-elev/60 p-3 flex justify-between text-[13px] tabular mb-4">
              {(() => { const s = totals(draft.items); return <><b>{s.kcal} kcal</b><span>P {s.protein_g}g</span><span>K {s.carbs_g}g</span><span>F {s.fat_g}g</span>{s.sodium_mg != null && <span>Na {s.sodium_mg}mg</span>}</>; })()}
            </div>
            <p className="text-[11px] text-muted mb-3 flex gap-1.5"><Info size={12} className="shrink-0 mt-0.5" />{t('meal.estimateNote')}</p>
            <div className={cx('grid gap-3', draft.id ? 'grid-cols-2' : 'grid-cols-1')}>
              {draft.id && <Button variant="danger" onClick={async () => { if (confirm(t('common.confirmDelete'))) { await mm.remove.mutateAsync(draft.id!); setDraft(null); } }}><Trash2 size={16} />{t('common.delete')}</Button>}
              <Button disabled={busy || (!draft.items.length && !draft.title.trim())} onClick={save}>{t('common.save')}</Button>
            </div>
          </>
        )}
      </Sheet>
    </div>
  );
}

const r1 = (x: number) => Math.round(x * 10) / 10;
function guessType(): Meal['meal_type'] { const h = new Date().getHours(); return h < 10 ? 'breakfast' : h < 14 ? 'lunch' : h < 17 ? 'snack' : 'dinner'; }
function ScorePill({ s }: { s: number }) {
  const c = s >= 8 ? '#30D158' : s >= 5 ? '#FF9F0A' : '#FF453A';
  return <div className="shrink-0 h-11 w-11 rounded-2xl grid place-items-center font-bold tabular" style={{ background: c + '1F', color: c }}>{s}</div>;
}
