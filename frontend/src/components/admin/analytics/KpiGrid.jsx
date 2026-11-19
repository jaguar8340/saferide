import { ArrowDownRight, ArrowUpRight, Clock, Eye, LogOut, MousePointerClick, Send, Users } from "lucide-react";
import { delta, fmt, fmtDuration } from "./labels";

function Delta({ value, invert }) {
  if (value === null || value === undefined) return <span className="text-[10px] text-[#a8a29e]">neu</span>;
  if (value === 0) return <span className="text-[10px] text-[#a8a29e]">±0%</span>;
  const good = invert ? value < 0 : value > 0;
  const Icon = value > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={`inline-flex items-center gap-0.5 text-[10px] font-semibold ${good ? "text-[#15803d]" : "text-[#dc2626]"}`}>
      <Icon size={11} />
      {Math.abs(value)}%
    </span>
  );
}

export function KpiGrid({ totals, previous }) {
  const t = totals || {};
  const p = previous || {};
  const cards = [
    { id: "visitors", label: "Besucher", icon: Users, value: fmt(t.visitors), d: delta(t.visitors, p.visitors) },
    { id: "visits", label: "Besuche", icon: MousePointerClick, value: fmt(t.visits), d: delta(t.visits, p.visits) },
    { id: "pageviews", label: "Seitenaufrufe", icon: Eye, value: fmt(t.pageviews), d: delta(t.pageviews, p.pageviews) },
    { id: "duration", label: "Ø Besuchsdauer", icon: Clock, value: fmtDuration(t.avg_duration_s), d: delta(t.avg_duration_s, p.avg_duration_s) },
    { id: "bounce", label: "Absprungrate", icon: LogOut, value: `${t.bounce_rate || 0}%`, d: delta(t.bounce_rate, p.bounce_rate), invert: true },
    { id: "conversions", label: "Anfragen", icon: Send, value: fmt(t.conversions), d: delta(t.conversions, p.conversions), sub: `${t.conversion_rate || 0}% der Besuche`, accent: true },
  ];
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3" data-testid="analytics-kpis">
      {cards.map((c, i) => (
        <div
          key={c.id}
          data-testid={`analytics-kpi-${c.id}`}
          style={{ animationDelay: `${i * 50}ms` }}
          className={`rounded-2xl border p-4 animate-in fade-in slide-in-from-bottom-1 duration-500 fill-mode-both ${
            c.accent ? "bg-[#0f172a] border-[#0f172a] text-white" : "bg-white border-[#e7e5e4]"
          }`}
        >
          <div className={`flex items-center gap-1.5 text-[10px] font-semibold tracking-widest uppercase ${c.accent ? "text-white/60" : "text-[#78716c]"}`}>
            <c.icon size={12} className={c.accent ? "text-[#ff5a36]" : "text-[#ff5a36]"} />
            {c.label}
          </div>
          <div className="mt-2 font-display text-2xl md:text-3xl leading-none tabular-nums" data-testid={`analytics-kpi-${c.id}-value`}>
            {c.value}
          </div>
          <div className="mt-2 flex items-center gap-2">
            <Delta value={c.d} invert={c.invert} />
            <span className={`text-[10px] ${c.accent ? "text-white/50" : "text-[#a8a29e]"}`}>{c.sub || "vs. Vorperiode"}</span>
          </div>
        </div>
      ))}
    </div>
  );
}
