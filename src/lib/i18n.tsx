import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { da } from '@/locales/da';
import { en } from '@/locales/en';

export type Lang = 'da' | 'en';
export type LangPref = 'system' | Lang;
const dicts: Record<Lang, Record<string, string>> = { da, en };

export function detectLang(): Lang {
  const langs = navigator.languages?.length ? navigator.languages : [navigator.language];
  for (const l of langs) {
    const c = l.toLowerCase().slice(0, 2);
    if (c === 'da') return 'da';
    if (c === 'en') return 'en';
  }
  return 'en';
}

type TFn = (key: string, params?: Record<string, string | number>) => string;
const Ctx = createContext<{ lang: Lang; pref: LangPref; setPref: (p: LangPref) => void; t: TFn; locale: string }>(null!);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [pref, setPrefState] = useState<LangPref>(() => (localStorage.getItem('pl.lang') as LangPref) || 'system');
  const lang: Lang = pref === 'system' ? detectLang() : pref;
  const value = useMemo(() => {
    const d = dicts[lang];
    const t: TFn = (key, params) => {
      let s = d[key] ?? dicts.da[key] ?? key;
      if (params) for (const [k, v] of Object.entries(params)) s = s.split(`{${k}}`).join(String(typeof v === 'number' ? v.toLocaleString(lang === 'da' ? 'da-DK' : 'en-GB') : v));
      return s;
    };
    document.documentElement.lang = lang;
    return { lang, pref, t, locale: lang === 'da' ? 'da-DK' : 'en-GB', setPref: (p: LangPref) => { localStorage.setItem('pl.lang', p); setPrefState(p); } };
  }, [lang, pref]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export const useI18n = () => useContext(Ctx);
export const useT = () => useContext(Ctx).t;
