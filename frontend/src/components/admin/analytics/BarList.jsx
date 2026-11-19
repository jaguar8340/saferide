import { fmt } from "./labels";

/** Card with a ranked list and proportional bars. rows: [{key, label, value, meta?, right?, icon?}] */
export function BarList({ title, icon: Icon, rows, empty = "Noch keine Daten.", testid, tabs, activeTab, onTab, footer }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <div className="bg-white border border-[#e7e5e4] rounded-2xl p-4 md:p-5 flex flex-col" data-testid={testid}>
      <div className="flex items-center gap-2 mb-3">
        {Icon && <Icon size={14} className="text-[#ff5a36]" />}
        <h3 className="font-display text-lg leading-none">{title}</h3>
        {tabs && (
          <div className="ml-auto flex bg-[#f5f5f4] rounded-full p-0.5">
            {tabs.map((t) => (
              <button key={t.id} type="button" onClick={() => onTab(t.id)} data-testid={`${testid}-tab-${t.id}`}
                className={`text-[10px] font-semibold px-2.5 py-1 rounded-full transition-colors ${
                  activeTab === t.id ? "bg-white text-[#0f172a] shadow-sm" : "text-[#78716c] hover:text-[#0f172a]"
                }`}>
                {t.label}
              </button>
            ))}
          </div>
        )}
      </div>
      {rows.length === 0 ? (
        <div className="text-xs text-[#a8a29e] py-6 text-center flex-1">{empty}</div>
      ) : (
        <ul className="space-y-1.5">
          {rows.map((r) => (
            <li key={r.key} className="relative flex items-center gap-2 text-sm px-2.5 py-1.5 rounded-lg overflow-hidden" data-testid={`${testid}-row`}>
              <span className="absolute inset-y-0 left-0 bg-[#ff5a36]/10 rounded-lg transition-[width] duration-700"
                style={{ width: `${Math.max(3, (r.value / max) * 100)}%` }} />
              {r.icon && <span className="relative shrink-0">{r.icon}</span>}
              <span className="relative flex-1 min-w-0 truncate text-[#0f172a]" title={r.title || r.label}>{r.label}</span>
              {r.meta && <span className="relative shrink-0 text-[10px] text-[#78716c]">{r.meta}</span>}
              {r.right}
              <span className="relative shrink-0 w-12 text-right font-semibold tabular-nums">{fmt(r.value)}</span>
            </li>
          ))}
        </ul>
      )}
      {footer && <div className="mt-3 pt-3 border-t border-[#f1f5f9]">{footer}</div>}
    </div>
  );
}
