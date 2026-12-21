export function Logo({ suffix }: { suffix?: string }) {
  return (
    <div className="flex items-baseline gap-2">
      <span className="font-display text-lg font-bold tracking-tight">PARALELO</span>
      {suffix && <span className="font-mono text-[11px] uppercase tracking-widest text-lime">{suffix}</span>}
    </div>
  );
}
