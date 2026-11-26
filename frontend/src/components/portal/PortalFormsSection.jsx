import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, ClipboardList } from "lucide-react";

/** Schüler-Portal: offene Formulare (nur wenn vorhanden). */
export function PortalFormsSection({ api }) {
  const [items, setItems] = useState([]);
  useEffect(() => {
    api.get("/portal/forms").then((r) => setItems(r.data || [])).catch(() => {});
  }, [api]);
  if (!items.length) return null;
  return (
    <section data-testid="portal-forms" className="bg-[#0f172a] text-white rounded-2xl p-4 md:p-5">
      <div className="flex items-center gap-2 mb-3">
        <ClipboardList size={14} className="text-[#ff5a36]" />
        <h2 className="font-display text-base">Offene Formulare</h2>
        <span className="ml-auto text-[10px] font-semibold bg-[#ff5a36] px-2 py-0.5 rounded-full">{items.length}</span>
      </div>
      <ul className="space-y-2">
        {items.map((f) => (
          <li key={f.path}>
            <Link to={f.path} data-testid="portal-form-link"
              className="flex items-center gap-3 bg-white/5 hover:bg-white/10 rounded-xl px-4 py-3 min-h-[52px] transition-colors">
              <span className="flex-1 min-w-0">
                <span className="block text-sm font-semibold truncate">{f.title}</span>
                <span className="block text-[11px] text-white/50">Bitte ausfüllen</span>
              </span>
              <ChevronRight size={16} className="text-[#ff5a36]" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
