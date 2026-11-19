import { useEffect, useState } from "react";
import { BarChart3, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { api, formatApiError } from "@/lib/api";
import { KpiGrid } from "./analytics/KpiGrid";
import { TrafficChart } from "./analytics/TrafficChart";
import { LiveBadge, LivePanel, useLive } from "./analytics/LivePanel";
import { CampaignsCard, ConversionsCard, DevicesCard, PagesCard, PlacesCard, SourcesCard } from "./analytics/Sections";
import { SetupHelp } from "./analytics/SetupHelp";
import { RANGES, rangeDates } from "./analytics/labels";

/** Admin → Statistik: cookie-freie Besucherstatistik der Website. */
export default function AnalyticsDashboard() {
  const [range, setRange] = useState("30d");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const live = useLive();

  useEffect(() => {
    let alive = true;
    setLoading(true);
    api.get("/analytics/summary", { params: rangeDates(range) })
      .then((r) => alive && setData(r.data))
      .catch((e) => toast.error(formatApiError(e)))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [range]);

  return (
    <div className="space-y-4" data-testid="admin-analytics">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <BarChart3 size={18} className="text-[#ff5a36]" />
          <h2 className="font-display text-2xl leading-none">Statistik</h2>
        </div>
        <LiveBadge count={live.count} />
        {loading && <Loader2 size={14} className="animate-spin text-[#ff5a36]" />}
        <div className="w-full md:w-auto md:ml-auto flex gap-1 bg-white border border-[#e7e5e4] rounded-full p-1 overflow-x-auto no-scrollbar"
          data-testid="analytics-range">
          {RANGES.map((r) => (
            <button key={r.id} type="button" onClick={() => setRange(r.id)} data-testid={`analytics-range-${r.id}`}
              className={`shrink-0 flex-1 md:flex-none whitespace-nowrap text-[11px] font-semibold px-2.5 md:px-3 py-1.5 rounded-full transition-colors ${
                range === r.id ? "bg-[#0f172a] text-white" : "text-[#57534e] hover:text-[#0f172a]"
              }`}>
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {data && (
        <>
          <KpiGrid totals={data.totals} previous={data.previous} />
          <TrafficChart series={data.series} hourly={data.hourly} />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <SourcesCard sources={data.sources} channels={data.channels} />
            <PlacesCard regions={data.regions} cities={data.cities} countries={data.countries} />
          </div>
          <CampaignsCard campaigns={data.campaigns} />
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <PagesCard pages={data.pages} entries={data.entries} />
            <DevicesCard devices={data.devices} browsers={data.browsers} os={data.os} />
            <div className="space-y-4">
              <ConversionsCard byKind={data.conversions_by_kind} total={data.totals.conversions} />
              <LivePanel live={live} />
            </div>
          </div>
          <SetupHelp />
          <p className="flex items-start gap-1.5 text-[11px] text-[#a8a29e] leading-relaxed" data-testid="analytics-privacy-note">
            <ShieldCheck size={12} className="mt-0.5 shrink-0" />
            <span>
              Ohne Cookies · keine IP-Adressen gespeichert · Besucher werden pro Tag gezählt · Orte sind ungefähr.
              Ihre eigenen Besuche (angemeldet im Admin) werden nicht gezählt. Standortdaten:{" "}
              <a href="https://db-ip.com" target="_blank" rel="noopener noreferrer" className="underline hover:text-[#78716c]">IP Geolocation by DB-IP</a>.
            </span>
          </p>
        </>
      )}
    </div>
  );
}
