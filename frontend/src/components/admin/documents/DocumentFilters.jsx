import { Car, Folder, FolderPlus, Layers, X } from "lucide-react";

const chip = (active) =>
  `shrink-0 inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full border transition-colors ${
    active ? "bg-[#0f172a] border-[#0f172a] text-white" : "bg-white border-[#e7e5e4] text-[#334155] hover:border-[#ff5a36]"
  }`;

/** Kategorien: Seitenleiste am Desktop, wischbare Chips auf dem Handy. */
export function CategoryFilter({ categories, totalCount, active, onPick, onAdd, onRemove }) {
  const all = [{ name: null, label: "Alle", count: totalCount }, ...categories.map((c) => ({ ...c, label: c.name || "Ohne Kategorie" }))];
  return (
    <>
      <div className="md:hidden flex gap-1.5 overflow-x-auto no-scrollbar -mx-1 px-1" data-testid="documents-categories-mobile">
        {all.filter((c) => c.name === null || c.count > 0 || c.name === active).map((c) => (
          <button key={c.name ?? "__all__"} type="button" onClick={() => onPick(c.name)} className={chip(active === c.name)}
            data-testid={`documents-category-chip-${c.name ?? "all"}`}>
            {c.name === null ? <Layers size={11} /> : <Folder size={11} />}
            {c.label}
            <span className="opacity-60 tabular-nums">{c.count}</span>
          </button>
        ))}
        <button type="button" onClick={onAdd} className={chip(false)} aria-label="Kategorie hinzufügen">
          <FolderPlus size={12} />
        </button>
      </div>

      <aside className="hidden md:block bg-white border border-[#e7e5e4] rounded-2xl p-3 md:sticky md:top-4">
        <div className="text-[10px] font-semibold tracking-widest uppercase text-[#78716c] px-2 mb-2">Kategorien</div>
        <ul className="space-y-0.5" data-testid="documents-categories">
          {all.map((c) => (
            <li key={c.name ?? "__all__"} className="group flex items-center">
              <button
                type="button"
                onClick={() => onPick(c.name)}
                data-testid={c.name === null ? "documents-category-all" : `documents-category-${c.name || "unclassified"}`}
                className={`flex-1 text-left flex items-center gap-2 px-2 py-1.5 rounded-lg text-sm min-w-0 transition-colors ${
                  active === c.name ? "bg-[#fff7ed] text-[#c2410c] font-semibold" : "text-[#334155] hover:bg-[#fafaf9]"
                }`}
              >
                {c.name === null ? <Layers size={12} /> : <Folder size={12} />}
                <span className={`flex-1 truncate ${c.name === "" ? "italic text-[#a8a29e]" : ""}`}>{c.label}</span>
                <span className="text-[10px] text-[#a8a29e]">{c.count}</span>
              </button>
              {c.name && c.count === 0 && (
                <button type="button" onClick={() => onRemove(c.name)} title="Leere Kategorie entfernen"
                  data-testid={`documents-category-remove-${c.name}`}
                  className="opacity-0 group-hover:opacity-100 w-6 h-6 flex items-center justify-center rounded text-[#a8a29e] hover:text-[#dc2626]">
                  <X size={11} />
                </button>
              )}
            </li>
          ))}
        </ul>
        <button type="button" onClick={onAdd} data-testid="documents-category-add"
          className="w-full mt-2 flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs font-semibold text-[#78716c] hover:text-[#ff5a36] hover:bg-[#fff7ed]">
          <FolderPlus size={12} /> Kategorie hinzufügen
        </button>
      </aside>
    </>
  );
}

export function VehicleFilter({ vehicles, active, onPick }) {
  if (vehicles.length === 0) return null;
  return (
    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar -mx-1 px-1 mb-3" data-testid="documents-vehicle-filter">
      <span className="shrink-0 text-[10px] font-semibold tracking-widest uppercase text-[#78716c] mr-1 inline-flex items-center gap-1">
        <Car size={12} /> Fahrzeug
      </span>
      <button type="button" onClick={() => onPick(null)} className={chip(active === null)} data-testid="documents-vehicle-all">
        Alle
      </button>
      {vehicles.map((v, i) => (
        <button key={v.name} type="button" onClick={() => onPick(active === v.name ? null : v.name)}
          className={chip(active === v.name)} data-testid={`documents-vehicle-${i}`}>
          {v.name}
          <span className="opacity-60 tabular-nums">{v.count}</span>
        </button>
      ))}
    </div>
  );
}
