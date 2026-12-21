import type { ReactNode } from 'react';
import { optionOf, type Tone } from '@/lib/constants';

const TONES: Record<Tone, string> = {
  neutral: 'bg-white/5 text-white/70 border-white/10',
  lime: 'bg-lime/10 text-lime border-lime/30',
  amber: 'bg-amber-400/10 text-amber-300 border-amber-400/30',
  red: 'bg-red-500/10 text-red-300 border-red-500/30',
  blue: 'bg-sky-400/10 text-sky-300 border-sky-400/30',
};

export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 font-mono text-[11px] ${TONES[tone]}`}>
      {children}
    </span>
  );
}

export function StatusBadge({ list, value }: { list: Parameters<typeof optionOf>[0]; value: string | null | undefined }) {
  const o = optionOf(list, value);
  return <Badge tone={o.tone}>{o.label}</Badge>;
}

export function Progress({ value, size = 'md' }: { value: number; size?: 'sm' | 'md' }) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className="flex items-center gap-3">
      <div className={`w-full overflow-hidden rounded-full bg-white/10 ${size === 'sm' ? 'h-1.5' : 'h-2'}`}>
        <div className="h-full rounded-full bg-lime transition-all" style={{ width: `${v}%` }} />
      </div>
      <span className="w-10 shrink-0 text-right font-mono text-xs text-white/70">{v}%</span>
    </div>
  );
}

export function PageHeader({
  eyebrow, title, description, actions,
}: { eyebrow?: string; title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
        <h1 className="font-display text-2xl font-bold tracking-tight md:text-3xl">{title}</h1>
        {description && <div className="mt-2 text-sm text-white/60">{description}</div>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Card({ className = '', children }: { className?: string; children: ReactNode }) {
  return <div className={`card ${className}`}>{children}</div>;
}

export function SectionTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 className="font-display text-sm font-bold uppercase tracking-wide text-white/90">{children}</h2>
      {aside}
    </div>
  );
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className="card p-5">
      <p className="eyebrow">{label}</p>
      <p className="mt-3 font-display text-3xl font-bold">{value}</p>
      {hint && <p className="mt-1 text-xs text-white/50">{hint}</p>}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-xl border border-dashed border-line px-6 py-10 text-center text-sm text-white/40">{children}</div>;
}

export function Flash({ error, ok }: { error?: string; ok?: string }) {
  if (!error && !ok) return null;
  return (
    <div
      className={`mb-6 rounded-lg border px-4 py-3 text-sm ${
        error ? 'border-red-500/40 bg-red-500/10 text-red-200' : 'border-lime/40 bg-lime/10 text-lime'
      }`}
    >
      {error ?? ok}
    </div>
  );
}

export function Field({ label, children, className = '' }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="label">{label}</span>
      {children}
    </label>
  );
}
