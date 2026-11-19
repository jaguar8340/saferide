import { useEffect, useState } from "react";
import { Monitor, Radio, Smartphone, Tablet } from "lucide-react";
import { api } from "@/lib/api";
import { pageLabel } from "./labels";

const DEVICE_ICON = { Handy: Smartphone, Tablet, Computer: Monitor };

const since = (iso) => {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  return m < 1 ? "gerade eben" : `seit ${m} Min`;
};

export function useLive() {
  const [live, setLive] = useState({ count: 0, visitors: [] });
  useEffect(() => {
    let alive = true;
    const load = () => api.get("/analytics/live").then((r) => alive && setLive(r.data)).catch(() => {});
    load();
    const id = setInterval(load, 15000);
    return () => { alive = false; clearInterval(id); };
  }, []);
  return live;
}

export function LiveBadge({ count }) {
  return (
    <span data-testid="analytics-live-badge"
      className="inline-flex items-center gap-2 bg-[#0f172a] text-white text-[11px] font-semibold px-3 py-1.5 rounded-full">
      <span className="relative flex w-2 h-2">
        {count > 0 && <span className="absolute inline-flex w-full h-full rounded-full bg-[#22c55e] opacity-75 animate-ping" />}
        <span className={`relative inline-flex w-2 h-2 rounded-full ${count > 0 ? "bg-[#22c55e]" : "bg-[#64748b]"}`} />
      </span>
      <span data-testid="analytics-live-count">{count}</span> gerade online
    </span>
  );
}

export function LivePanel({ live }) {
  return (
    <div className="bg-white border border-[#e7e5e4] rounded-2xl p-4 md:p-5" data-testid="analytics-live-panel">
      <div className="flex items-center gap-2 mb-3">
        <Radio size={14} className="text-[#22c55e]" />
        <h3 className="font-display text-lg leading-none">Live</h3>
        <span className="ml-auto text-[10px] text-[#a8a29e]">aktualisiert alle 15 s</span>
      </div>
      {live.visitors.length === 0 ? (
        <div className="text-xs text-[#a8a29e] py-6 text-center">Gerade ist niemand auf der Website.</div>
      ) : (
        <ul className="space-y-2">
          {live.visitors.map((v, i) => {
            const Icon = DEVICE_ICON[v.device] || Monitor;
            return (
              <li key={i} className="flex items-center gap-3 text-sm" data-testid="analytics-live-row">
                <span className="w-8 h-8 rounded-full bg-[#f0fdf4] text-[#15803d] flex items-center justify-center shrink-0">
                  <Icon size={14} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium text-[#0f172a]">{pageLabel(v.current_path)}</div>
                  <div className="text-[11px] text-[#78716c] truncate">
                    {[v.source, v.city || v.country, since(v.started), `${v.pageviews} Seite${v.pageviews === 1 ? "" : "n"}`].filter(Boolean).join(" · ")}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
