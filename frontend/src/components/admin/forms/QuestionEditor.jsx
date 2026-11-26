import { ArrowDown, ArrowUp, Plus, Trash2, X } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { TYPE_META } from "./formTypes";

const inputCls =
  "w-full text-[15px] md:text-sm bg-[#fbf9f6] border border-[#e2e8f0] rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-[#ff5a36] focus:bg-white transition-colors";

function OptionsEditor({ q, onChange, idx }) {
  const set = (i, v) => onChange({ options: q.options.map((o, j) => (j === i ? v : o)) });
  return (
    <div className="space-y-2">
      <div className="text-[10px] font-semibold tracking-widest uppercase text-[#78716c]">Antwort-Möglichkeiten</div>
      {q.options.map((o, i) => (
        <div key={i} className="flex items-center gap-2">
          <span className={`w-4 h-4 shrink-0 border-2 border-[#cbd5e1] ${q.type === "multi" ? "rounded" : "rounded-full"}`} />
          <input value={o} onChange={(e) => set(i, e.target.value)} placeholder={`Antwort ${i + 1}`}
            data-testid={`forms-q-${idx}-option-${i}`} className={inputCls} />
          <button type="button" onClick={() => onChange({ options: q.options.filter((_, j) => j !== i) })}
            disabled={q.options.length <= 2} aria-label="Antwort entfernen"
            className="w-8 h-8 shrink-0 flex items-center justify-center rounded-full text-[#a8a29e] hover:text-[#dc2626] disabled:opacity-30">
            <X size={14} />
          </button>
        </div>
      ))}
      <div className="flex flex-wrap gap-2 pt-1">
        <button type="button" onClick={() => onChange({ options: [...q.options, ""] })} data-testid={`forms-q-${idx}-add-option`}
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#ff5a36] px-2 py-1 rounded-full hover:bg-[#fff7ed]">
          <Plus size={12} /> Antwort hinzufügen
        </button>
        {q.type === "choice" && q.options.every((o) => !o.trim()) && (
          <button type="button" onClick={() => onChange({ options: ["Ja", "Nein"] })} data-testid={`forms-q-${idx}-yesno`}
            className="text-xs font-semibold text-[#57534e] px-2 py-1 rounded-full hover:bg-[#f5f5f4]">
            Ja / Nein einsetzen
          </button>
        )}
      </div>
    </div>
  );
}

export function QuestionEditor({ q, idx, total, onChange, onMove, onRemove }) {
  const meta = TYPE_META[q.type];
  const Icon = meta.icon;
  return (
    <div className="bg-white border border-[#e7e5e4] rounded-2xl p-4 md:p-5 animate-in fade-in slide-in-from-bottom-1 duration-300" data-testid={`forms-q-${idx}`}>
      <div className="flex items-center gap-2 mb-3">
        <span className="w-6 h-6 rounded-full bg-[#0f172a] text-white text-[11px] font-bold flex items-center justify-center">{idx + 1}</span>
        <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold tracking-widest uppercase text-[#c2410c] bg-[#fff7ed] px-2 py-1 rounded-full">
          <Icon size={11} /> {meta.label}
        </span>
        <div className="ml-auto flex items-center">
          <button type="button" onClick={() => onMove(-1)} disabled={idx === 0} aria-label="Nach oben" data-testid={`forms-q-${idx}-up`}
            className="w-8 h-8 flex items-center justify-center rounded-full text-[#57534e] hover:bg-[#f5f5f4] disabled:opacity-30"><ArrowUp size={14} /></button>
          <button type="button" onClick={() => onMove(1)} disabled={idx === total - 1} aria-label="Nach unten" data-testid={`forms-q-${idx}-down`}
            className="w-8 h-8 flex items-center justify-center rounded-full text-[#57534e] hover:bg-[#f5f5f4] disabled:opacity-30"><ArrowDown size={14} /></button>
          <button type="button" onClick={onRemove} aria-label="Frage löschen" data-testid={`forms-q-${idx}-remove`}
            className="w-8 h-8 flex items-center justify-center rounded-full text-[#dc2626] hover:bg-[#fef2f2]"><Trash2 size={14} /></button>
        </div>
      </div>
      <div className="space-y-3">
        <input value={q.label} onChange={(e) => onChange({ label: e.target.value })} placeholder="Frage eingeben …"
          data-testid={`forms-q-${idx}-label`} className={`${inputCls} font-semibold`} />
        <input value={q.help} onChange={(e) => onChange({ help: e.target.value })} placeholder="Hinweis zur Frage (optional)"
          data-testid={`forms-q-${idx}-help`} className={`${inputCls} text-[13px]`} />
        {(q.type === "choice" || q.type === "multi") && <OptionsEditor q={q} idx={idx} onChange={onChange} />}
        <label className="flex items-center gap-2.5 pt-1 cursor-pointer w-fit">
          <Switch checked={q.required} onCheckedChange={(v) => onChange({ required: v })} data-testid={`forms-q-${idx}-required`} />
          <span className="text-sm text-[#334155]">Pflichtfeld</span>
        </label>
      </div>
    </div>
  );
}
