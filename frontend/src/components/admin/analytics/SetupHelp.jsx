import { useState } from "react";
import { ChevronDown, Copy, Lightbulb } from "lucide-react";
import { toast } from "sonner";

const SNIPPETS = [
  {
    id: "ads",
    title: "Google-Ads-Kampagnen einzeln sehen",
    text: "Google Ads → Kampagne → Einstellungen → Weitere Einstellungen → Kampagnen-URL-Optionen → „Suffix der finalen URL“. Pro Kampagne einen eigenen Namen einsetzen:",
    code: "utm_source=google&utm_medium=cpc&utm_campaign=Fahrschule-Zuerich",
    note: "Klicks über Google Ads werden auch ohne Suffix als „Google Ads“ erkannt – dann aber ohne Kampagnen-Namen.",
  },
  {
    id: "gbp",
    title: "Google Unternehmensprofil (Maps) erkennen",
    text: "Im Google Unternehmensprofil als Website diese Adresse eintragen:",
    code: "https://saferide.ch/?utm_source=google-business",
  },
  {
    id: "ig",
    title: "Instagram-Bio erkennen",
    text: "Als Link in der Instagram-Bio eintragen:",
    code: "https://saferide.ch/?utm_source=instagram",
  },
  {
    id: "notrack",
    title: "Eigene Geräte nicht mitzählen",
    text: "Geräte, auf denen Sie im Admin angemeldet sind, werden nie gezählt. Für andere Geräte (z. B. Familie) diese Adresse einmal auf dem Gerät öffnen – mit ?notrack=0 wieder einschalten:",
    code: "https://saferide.ch/?notrack=1",
  },
];

export function SetupHelp() {
  const [open, setOpen] = useState(false);
  const copy = (v) => navigator.clipboard?.writeText(v).then(() => toast.success("Kopiert"), () => {});
  return (
    <div className="bg-[#fff7ed] border border-[#fed7aa] rounded-2xl" data-testid="analytics-help">
      <button type="button" onClick={() => setOpen((o) => !o)} data-testid="analytics-help-toggle"
        className="w-full flex items-center gap-2 px-4 md:px-5 py-3.5 text-left">
        <Lightbulb size={14} className="text-[#ea580c]" />
        <span className="text-sm font-semibold text-[#0f172a]">Tipps: Kampagnen, Google Maps &amp; Instagram richtig erkennen</span>
        <ChevronDown size={15} className={`ml-auto text-[#78716c] transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="px-4 md:px-5 pb-5 grid md:grid-cols-2 gap-4">
          {SNIPPETS.map((s) => (
            <div key={s.id} className="bg-white rounded-xl border border-[#fde3c8] p-4">
              <div className="text-sm font-semibold text-[#0f172a] mb-1">{s.title}</div>
              <p className="text-xs text-[#57534e] leading-relaxed">{s.text}</p>
              <div className="mt-2 flex items-center gap-2 bg-[#fafaf9] border border-[#e7e5e4] rounded-lg px-2.5 py-2">
                <code className="text-[11px] text-[#0f172a] break-all flex-1">{s.code}</code>
                <button type="button" onClick={() => copy(s.code)} aria-label="Kopieren" data-testid={`analytics-help-copy-${s.id}`}
                  className="shrink-0 w-7 h-7 flex items-center justify-center rounded-md hover:bg-[#f1f5f9] text-[#78716c]">
                  <Copy size={12} />
                </button>
              </div>
              {s.note && <p className="text-[11px] text-[#78716c] mt-2">{s.note}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
