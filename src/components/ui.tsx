import { useEffect, type ReactNode, type ButtonHTMLAttributes } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronRight, X } from 'lucide-react';
import { Link } from 'react-router-dom';

export function cx(...c: (string | false | null | undefined)[]) { return c.filter(Boolean).join(' '); }

export function Card({ children, className, onClick, delay = 0 }: { children: ReactNode; className?: string; onClick?: () => void; delay?: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay, ease: [0.2, 0.8, 0.2, 1] }}
      onClick={onClick}
      className={cx('card p-5', onClick && 'cursor-pointer active:scale-[0.99] transition-transform', className)}
    >{children}</motion.div>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return <div className="flex items-end justify-between px-1 mb-2.5 mt-7"><h2 className="text-[20px] font-bold tracking-tight">{children}</h2>{action}</div>;
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="flex items-end justify-between mb-5 mt-2">
      <div>
        {subtitle && <div className="label mb-1">{subtitle}</div>}
        <h1 className="text-[32px] leading-none font-bold tracking-tight">{title}</h1>
      </div>
      {action}
    </div>
  );
}

export function Button({ variant = 'primary', className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger' }) {
  return <button {...p} className={cx(`btn-${variant}`, className)} />;
}

export function Segmented<T extends string | number>({ value, options, onChange, className }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; className?: string }) {
  return (
    <div className={cx('relative flex rounded-2xl bg-elev/80 p-1', className)}>
      {options.map((o) => (
        <button key={String(o.value)} onClick={() => onChange(o.value)} className={cx('relative z-10 flex-1 rounded-xl py-2 text-[13px] font-semibold transition-colors', value === o.value ? 'text-ink' : 'text-muted')}>
          {value === o.value && <motion.span layoutId={`seg-${options.map((x) => x.value).join()}`} className="absolute inset-0 -z-10 rounded-xl bg-card shadow-sm" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title?: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [open]);
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 flex items-end justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
          <motion.div
            initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', stiffness: 380, damping: 38 }}
            className="relative w-full max-w-lg max-h-[92vh] overflow-y-auto no-scrollbar rounded-t-[2rem] bg-card px-5 pt-3 pb-8 safe-bottom"
          >
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-line/15" />
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-[20px] font-bold tracking-tight">{title}</h3>
              <button onClick={onClose} className="h-8 w-8 rounded-full bg-elev grid place-items-center" aria-label="close"><X size={16} /></button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block mb-4">
      <div className="text-[13px] font-semibold text-muted mb-1.5 px-1">{label}</div>
      {children}
      {hint && <div className="text-[12px] text-muted mt-1.5 px-1">{hint}</div>}
    </label>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
      className={cx('relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors', checked ? 'bg-[#34C759]' : 'bg-line/15')}>
      <motion.span layout transition={{ type: 'spring', stiffness: 600, damping: 35 }} className={cx('absolute top-[2px] h-[27px] w-[27px] rounded-full bg-white shadow', checked ? 'right-[2px]' : 'left-[2px]')} />
    </button>
  );
}

export function Row({ icon, title, subtitle, to, onClick, right, danger }: { icon?: ReactNode; title: ReactNode; subtitle?: ReactNode; to?: string; onClick?: () => void; right?: ReactNode; danger?: boolean }) {
  const inner = (
    <div className="flex items-center gap-3.5 py-3.5 px-4">
      {icon && <div className={cx('h-9 w-9 shrink-0 rounded-xl grid place-items-center', danger ? 'bg-red-500/10 text-red-500' : 'bg-accent/10 text-accent')}>{icon}</div>}
      <div className="min-w-0 flex-1">
        <div className={cx('text-[15px] font-medium truncate', danger && 'text-red-500')}>{title}</div>
        {subtitle && <div className="text-[13px] text-muted truncate">{subtitle}</div>}
      </div>
      {right ?? ((to || onClick) && <ChevronRight size={18} className="text-muted/60" />)}
    </div>
  );
  if (to) return <Link to={to} className="block active:bg-elev/60 transition">{inner}</Link>;
  if (onClick) return <button onClick={onClick} className="block w-full text-left active:bg-elev/60 transition">{inner}</button>;
  return inner;
}

export function List({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('card overflow-hidden divide-y divide-line/[0.06] p-0', className)}>{children}</div>;
}

export function Ring({ value, size = 120, stroke = 11, color = 'url(#ringGrad)', children }: { value: number; size?: number; stroke?: number; color?: string; children?: ReactNode }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="rgb(var(--accent))" /><stop offset="100%" stopColor="rgb(var(--accent2))" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgb(var(--line) / 0.08)" strokeWidth={stroke} />
        <motion.circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - Math.max(0, Math.min(1, value))) }}
          transition={{ duration: 1.2, ease: [0.2, 0.8, 0.2, 1] }} />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}

export function Bar({ value, color }: { value: number; color?: string }) {
  return (
    <div className="h-2 w-full rounded-full bg-line/[0.08] overflow-hidden">
      <motion.div className="h-full rounded-full" style={{ background: color ?? 'linear-gradient(90deg, rgb(var(--accent)), rgb(var(--accent2)))' }}
        initial={{ width: 0 }} animate={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }} transition={{ duration: 1, ease: [0.2, 0.8, 0.2, 1] }} />
    </div>
  );
}

export function Empty({ icon, title, text, action }: { icon: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="card p-8 text-center">
      <div className="mx-auto mb-3 h-12 w-12 rounded-2xl bg-accent/10 text-accent grid place-items-center">{icon}</div>
      <div className="font-semibold">{title}</div>
      {text && <div className="text-[14px] text-muted mt-1">{text}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <span className={cx('inline-block h-5 w-5 animate-spin rounded-full border-2 border-current border-r-transparent', className)} />;
}

export function Chips<T extends string>({ options, value, onChange, multi }: { options: { value: T; label: string }[]; value: T[]; onChange: (v: T[]) => void; multi?: boolean }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => {
        const on = value.includes(o.value);
        return (
          <button type="button" key={o.value} className={cx('chip', on && 'chip-on')}
            onClick={() => onChange(multi ? (on ? value.filter((x) => x !== o.value) : [...value, o.value]) : [o.value])}>{o.label}</button>
        );
      })}
    </div>
  );
}

export function NumberInput({ value, onChange, placeholder, step = 1, min, max, suffix }: { value: number | null | undefined; onChange: (v: number | null) => void; placeholder?: string; step?: number; min?: number; max?: number; suffix?: string }) {
  return (
    <div className="relative">
      <input className="input tabular pr-14" type="number" inputMode="decimal" step={step} min={min} max={max} placeholder={placeholder}
        value={value ?? ''} onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))} />
      {suffix && <span className="absolute right-4 top-1/2 -translate-y-1/2 text-muted text-[14px]">{suffix}</span>}
    </div>
  );
}
