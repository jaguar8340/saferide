import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { fmt } from "./labels";

const label = (key, hourly) => {
  if (hourly) return `${key} Uhr`;
  const [, m, d] = key.split("-");
  return `${d}.${m}.`;
};

function ChartTooltip({ active, payload, hourly }) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  return (
    <div className="bg-[#0f172a] text-white rounded-xl px-3 py-2 text-xs shadow-xl">
      <div className="font-semibold mb-1">{label(row.key, hourly)}</div>
      <div className="flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-[#ff5a36]" /> {fmt(row.visitors)} Besucher</div>
      <div className="flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-[#94a3b8]" /> {fmt(row.pageviews)} Seitenaufrufe</div>
    </div>
  );
}

export function TrafficChart({ series, hourly }) {
  const data = series || [];
  return (
    <div className="bg-white border border-[#e7e5e4] rounded-2xl p-4 md:p-5" data-testid="analytics-chart">
      <div className="flex items-center gap-4 mb-3">
        <h3 className="font-display text-lg">Verlauf</h3>
        <div className="ml-auto flex items-center gap-4 text-[11px] text-[#64748b]">
          <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#ff5a36]" /> Besucher</span>
          <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#cbd5e1]" /> Seitenaufrufe</span>
        </div>
      </div>
      <div className="h-56 md:h-64 -ml-3">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="gVisitors" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ff5a36" stopOpacity={0.35} />
                <stop offset="100%" stopColor="#ff5a36" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="#f1f5f9" vertical={false} />
            <XAxis dataKey="key" tickFormatter={(k) => label(k, hourly)} tick={{ fontSize: 10, fill: "#94a3b8" }}
              axisLine={false} tickLine={false} minTickGap={24} />
            <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: "#94a3b8" }} axisLine={false} tickLine={false} width={36} />
            <Tooltip content={<ChartTooltip hourly={hourly} />} cursor={{ stroke: "#e2e8f0" }} />
            <Area type="monotone" dataKey="pageviews" stroke="#cbd5e1" strokeWidth={2} fill="#f1f5f9" fillOpacity={0.6} />
            <Area type="monotone" dataKey="visitors" stroke="#ff5a36" strokeWidth={2.5} fill="url(#gVisitors)" />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
