import { useState } from "react";
import { FileText, Globe2, MapPin, Megaphone, Monitor, Send, Smartphone, Tablet } from "lucide-react";
import CantonWappen from "@/components/site/CantonWappen";
import { BarList } from "./BarList";
import { CHANNEL_COLORS, KIND_LABELS, fmt, pageLabel } from "./labels";

const ConvPill = ({ n }) => (
  <span className={`relative shrink-0 inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${
    n ? "bg-[#0f172a] text-white" : "bg-[#f5f5f4] text-[#a8a29e]"}`} title="Anfragen">
    <Send size={9} /> {n}
  </span>
);

export function SourcesCard({ sources, channels }) {
  const total = channels.reduce((s, c) => s + c.visits, 0) || 1;
  const footer = (
    <div>
      <div className="flex h-2 rounded-full overflow-hidden bg-[#f1f5f9]" data-testid="analytics-channels-bar">
        {channels.map((c) => (
          <span key={c.name} style={{ width: `${(c.visits / total) * 100}%`, background: CHANNEL_COLORS[c.name] || "#94a3b8" }} />
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
        {channels.map((c) => (
          <span key={c.name} className="inline-flex items-center gap-1.5 text-[10px] text-[#57534e]">
            <span className="w-2 h-2 rounded-full" style={{ background: CHANNEL_COLORS[c.name] || "#94a3b8" }} />
            {c.name || "—"} {Math.round((c.visits / total) * 100)}%
          </span>
        ))}
      </div>
    </div>
  );
  return (
    <BarList title="Herkunft (Weg)" icon={Globe2} testid="analytics-sources" footer={channels.length ? footer : null}
      rows={sources.map((s) => ({
        key: s.name, label: s.name, value: s.visits,
        icon: <span className="block w-2 h-2 rounded-full" style={{ background: CHANNEL_COLORS[s.channel] || "#94a3b8" }} />,
        right: <ConvPill n={s.conversions} />,
      }))} />
  );
}

export function CampaignsCard({ campaigns }) {
  return (
    <div className="bg-white border border-[#e7e5e4] rounded-2xl p-4 md:p-5" data-testid="analytics-campaigns">
      <div className="flex items-center gap-2 mb-3">
        <Megaphone size={14} className="text-[#ff5a36]" />
        <h3 className="font-display text-lg leading-none">Kampagnen</h3>
      </div>
      {campaigns.length === 0 ? (
        <div className="text-xs text-[#a8a29e] py-6 text-center">
          Noch keine Kampagnen-Besuche. Tipp unten: Kampagnen-Namen in Google Ads hinterlegen.
        </div>
      ) : (
        <div className="overflow-x-auto -mx-1">
          <table className="w-full text-sm min-w-[420px]">
            <thead>
              <tr className="text-[10px] uppercase tracking-widest text-[#78716c] text-left">
                <th className="font-semibold px-1 pb-2">Kampagne</th>
                <th className="font-semibold px-1 pb-2 text-right">Besuche</th>
                <th className="font-semibold px-1 pb-2 text-right">Seiten</th>
                <th className="font-semibold px-1 pb-2 text-right">Anfragen</th>
                <th className="font-semibold px-1 pb-2 text-right">Rate</th>
              </tr>
            </thead>
            <tbody>
              {campaigns.map((c) => (
                <tr key={c.name} className="border-t border-[#f1f5f9]" data-testid="analytics-campaigns-row">
                  <td className="px-1 py-2">
                    <div className="font-medium text-[#0f172a] truncate max-w-[220px]">{c.name}</div>
                    <div className="text-[10px] text-[#78716c]">{c.source}</div>
                  </td>
                  <td className="px-1 py-2 text-right tabular-nums">{fmt(c.visits)}</td>
                  <td className="px-1 py-2 text-right tabular-nums">{fmt(c.pageviews)}</td>
                  <td className="px-1 py-2 text-right tabular-nums font-semibold">{fmt(c.conversions)}</td>
                  <td className="px-1 py-2 text-right tabular-nums text-[#57534e]">
                    {c.visits ? `${Math.round((100 * c.conversions) / c.visits)}%` : "–"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function PagesCard({ pages, entries }) {
  const [tab, setTab] = useState("pages");
  const rows = tab === "pages"
    ? pages.map((p) => ({ key: p.name, label: pageLabel(p.name, p.title), title: p.name, value: p.views, meta: `${fmt(p.visitors)} Bes.` }))
    : entries.map((p) => ({ key: p.name, label: pageLabel(p.name, p.title), title: p.name, value: p.visits }));
  return (
    <BarList title="Seiten" icon={FileText} testid="analytics-pages" rows={rows}
      tabs={[{ id: "pages", label: "Aufrufe" }, { id: "entries", label: "Einstieg" }]} activeTab={tab} onTab={setTab} />
  );
}

const crest = (code) =>
  ["ZH", "SG", "SZ", "GR"].includes(code) ? <CantonWappen code={code} size="w-3.5 h-4" /> : (
    <span className="inline-flex w-6 justify-center text-[9px] font-bold text-[#78716c]">{code || "·"}</span>
  );

export function PlacesCard({ regions, cities, countries }) {
  const [tab, setTab] = useState("regions");
  const rows = {
    regions: regions.map((r) => ({ key: r.name, label: r.name, value: r.visits, icon: r.country === "CH" ? crest(r.canton) : null })),
    cities: cities.map((r) => ({ key: r.name, label: r.name, value: r.visits, meta: r.canton || r.country })),
    countries: countries.map((r) => ({ key: r.name, label: r.name, value: r.visits })),
  }[tab];
  return (
    <BarList title="Herkunft (Ort)" icon={MapPin} testid="analytics-places" rows={rows}
      tabs={[{ id: "regions", label: "Kantone" }, { id: "cities", label: "Orte" }, { id: "countries", label: "Länder" }]}
      activeTab={tab} onTab={setTab}
      empty="Noch keine Orte – die Standortdatenbank wird beim ersten Besuch geladen." />
  );
}

const DEVICE_ICONS = { Handy: Smartphone, Computer: Monitor, Tablet };

export function DevicesCard({ devices, browsers, os }) {
  const total = devices.reduce((s, d) => s + d.visits, 0) || 1;
  const order = ["Handy", "Computer", "Tablet"];
  const list = order.map((n) => devices.find((d) => d.name === n) || { name: n, visits: 0 });
  return (
    <div className="bg-white border border-[#e7e5e4] rounded-2xl p-4 md:p-5" data-testid="analytics-devices">
      <div className="flex items-center gap-2 mb-4">
        <Smartphone size={14} className="text-[#ff5a36]" />
        <h3 className="font-display text-lg leading-none">Geräte</h3>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {list.map((d) => {
          const Icon = DEVICE_ICONS[d.name];
          return (
            <div key={d.name} className="rounded-xl bg-[#fafaf9] border border-[#f1f5f9] p-3" data-testid={`analytics-device-${d.name}`}>
              <Icon size={16} className="text-[#0f172a]" />
              <div className="mt-2 font-display text-2xl leading-none tabular-nums">{Math.round((d.visits / total) * 100)}%</div>
              <div className="text-[10px] text-[#78716c] mt-1">{d.name} · {fmt(d.visits)}</div>
            </div>
          );
        })}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-4 text-xs">
        {[["Browser", browsers], ["System", os]].map(([title, rows]) => (
          <div key={title}>
            <div className="text-[10px] font-semibold tracking-widest uppercase text-[#78716c] mb-1.5">{title}</div>
            <ul className="space-y-1">
              {rows.slice(0, 5).map((r) => (
                <li key={r.name} className="flex justify-between gap-2">
                  <span className="truncate text-[#334155]">{r.name}</span>
                  <span className="tabular-nums text-[#78716c]">{Math.round((r.visits / total) * 100)}%</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ConversionsCard({ byKind, total }) {
  return (
    <div className="bg-[#0f172a] text-white rounded-2xl p-4 md:p-5" data-testid="analytics-conversions">
      <div className="flex items-center gap-2 mb-4">
        <Send size={14} className="text-[#ff5a36]" />
        <h3 className="font-display text-lg leading-none">Anfragen</h3>
        <span className="ml-auto font-display text-2xl tabular-nums">{fmt(total)}</span>
      </div>
      <ul className="space-y-2">
        {Object.entries(KIND_LABELS).map(([k, label]) => (
          <li key={k} className="flex items-center justify-between text-sm" data-testid={`analytics-conversions-${k}`}>
            <span className="text-white/70">{label}</span>
            <span className="font-semibold tabular-nums">{fmt(byKind?.[k])}</span>
          </li>
        ))}
      </ul>
      <p className="text-[10px] text-white/40 mt-4 leading-relaxed">
        Welche Quelle die Anfrage gebracht hat, sehen Sie bei „Herkunft (Weg)“ und „Kampagnen“.
      </p>
    </div>
  );
}
