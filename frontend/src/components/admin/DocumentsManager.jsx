/**
 * DocumentsManager — Admin-Dateiablage (Verträge, Fahrzeugausweise, Steuer …).
 * Titel, Kategorie, Fahrzeug (optional), Bemerkung, PDF/JPG-Upload nach Hetzner S3.
 */
import { useEffect, useMemo, useState } from "react";
import { FileText, Loader2, Plus, Search, X } from "lucide-react";
import { toast } from "sonner";
import { api, formatApiError } from "@/lib/api";
import { CategoryFilter, VehicleFilter } from "./documents/DocumentFilters";
import { DocumentModal } from "./documents/DocumentModal";
import { DocumentRow } from "./documents/DocumentRow";
import { uniqueNames } from "./documents/docUtils";

export default function DocumentsManager() {
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [vehicleSuggestions, setVehicleSuggestions] = useState([]);
  const [activeCategory, setActiveCategory] = useState(null);
  const [activeVehicle, setActiveVehicle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [modal, setModal] = useState(null); // { doc } | { doc: null } für neu

  const loadMeta = async () => {
    try {
      const [cats, vehs] = await Promise.all([api.get("/documents/categories"), api.get("/documents/vehicles")]);
      setCategories(cats.data || []);
      setVehicleSuggestions(vehs.data || []);
    } catch { /* silent */ }
  };

  useEffect(() => {
    (async () => {
      try {
        const docs = await api.get("/documents");
        setItems(docs.data || []);
      } catch (e) {
        toast.error(formatApiError(e));
      } finally {
        setLoading(false);
      }
    })();
    loadMeta();
  }, []);

  const usedVehicles = useMemo(() => {
    const counts = {};
    items.forEach((d) => { if (d.vehicle) counts[d.vehicle] = (counts[d.vehicle] || 0) + 1; });
    return Object.keys(counts).sort((a, b) => a.localeCompare(b)).map((name) => ({ name, count: counts[name] }));
  }, [items]);

  const filtered = useMemo(() => {
    const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return items.filter((d) => {
      if (activeCategory !== null && (d.category || "") !== activeCategory) return false;
      if (activeVehicle !== null && (d.vehicle || "") !== activeVehicle) return false;
      if (!terms.length) return true;
      const hay = [d.title, d.note, d.category, d.vehicle, d.original_filename].filter(Boolean).join(" ").toLowerCase();
      return terms.every((t) => hay.includes(t));
    });
  }, [items, query, activeCategory, activeVehicle]);

  const remove = async (doc) => {
    if (!window.confirm(`Datei „${doc.title}“ endgültig löschen?`)) return;
    try {
      await api.delete(`/documents/${doc.id}`);
      setItems((cur) => cur.filter((x) => x.id !== doc.id));
      loadMeta();
      toast.success("Datei gelöscht");
    } catch (e) {
      toast.error(formatApiError(e));
    }
  };

  const onSaved = (doc, isNew) => {
    setItems((cur) => (isNew ? [doc, ...cur] : cur.map((x) => (x.id === doc.id ? doc : x))));
    loadMeta();
    setModal(null);
  };

  const addCategory = async () => {
    const name = window.prompt("Name der neuen Kategorie:")?.trim();
    if (!name) return;
    try {
      await api.post("/documents/categories", { name });
      await loadMeta();
      setActiveCategory(name);
      toast.success(`Kategorie „${name}“ erstellt`);
    } catch (e) {
      toast.error(formatApiError(e));
    }
  };

  const removeCategory = async (name) => {
    if (!window.confirm(`Kategorie „${name}“ entfernen? (Dateien werden nicht gelöscht)`)) return;
    try {
      await api.delete(`/documents/categories/${encodeURIComponent(name)}`);
      loadMeta();
      if (activeCategory === name) setActiveCategory(null);
      toast.success("Kategorie entfernt");
    } catch (e) {
      toast.error(formatApiError(e));
    }
  };

  const hasFilter = query.trim() || activeCategory !== null || activeVehicle !== null;

  return (
    <div className="space-y-4" data-testid="admin-documents">
      <div className="bg-white border border-[#e7e5e4] rounded-2xl p-4 md:p-5 space-y-3">
        <div className="flex items-center gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-lg leading-tight flex items-center gap-2 whitespace-nowrap">
              <FileText size={16} className="text-[#ff5a36] shrink-0" />
              Dateien &amp; Unterlagen
            </h2>
            <div className="text-[11px] text-[#78716c] tabular-nums mt-0.5" data-testid="documents-count">
              {items.length} {items.length === 1 ? "Datei" : "Dateien"}
            </div>
          </div>
          <button type="button" onClick={() => setModal({ doc: null })} data-testid="documents-new"
            className="ml-auto shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 bg-[#ff5a36] hover:bg-[#e94418] text-white text-xs font-semibold px-3.5 py-2.5 rounded-full transition-colors active:scale-[0.97]">
            <Plus size={13} /> Neue Datei
          </button>
        </div>
        <div className="relative">
          <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#78716c]" />
          <input type="text" value={query} onChange={(e) => setQuery(e.target.value)} data-testid="documents-search"
            placeholder="Suchen nach Titel, Fahrzeug, Bemerkung …"
            className="w-full text-[15px] md:text-sm bg-[#fafaf9] border border-[#e7e5e4] rounded-full pl-9 pr-9 py-2 focus:outline-none focus:border-[#ff5a36]" />
          {query && (
            <button type="button" onClick={() => setQuery("")} aria-label="Suche löschen" data-testid="documents-search-clear"
              className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 flex items-center justify-center rounded-full text-[#78716c] hover:bg-[#f1f5f9]">
              <X size={13} />
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[220px,1fr] gap-4 items-start">
        <CategoryFilter categories={categories} totalCount={items.length} active={activeCategory}
          onPick={setActiveCategory} onAdd={addCategory} onRemove={removeCategory} />
        <div className="min-w-0">
          <VehicleFilter vehicles={usedVehicles} active={activeVehicle} onPick={setActiveVehicle} />
          {loading ? (
            <div className="flex items-center gap-2 text-sm text-[#78716c]">
              <Loader2 size={14} className="animate-spin" /> Lade Dateien …
            </div>
          ) : filtered.length === 0 ? (
            <div className="bg-white border border-dashed border-[#e7e5e4] rounded-2xl p-10 text-center text-sm text-[#78716c]" data-testid="documents-empty">
              {items.length === 0 ? "Noch keine Dateien hochgeladen." : hasFilter ? "Keine Dateien für diese Auswahl." : "Keine Dateien."}
            </div>
          ) : (
            <ul className="space-y-2" data-testid="documents-list">
              {filtered.map((doc) => (
                <DocumentRow key={doc.id} doc={doc} onEdit={(d) => setModal({ doc: d })} onDelete={remove} />
              ))}
            </ul>
          )}
        </div>
      </div>

      {modal && (
        <DocumentModal
          doc={modal.doc}
          categories={uniqueNames(categories.map((c) => c.name))}
          vehicles={vehicleSuggestions}
          defaultCategory={activeCategory || ""}
          onClose={() => setModal(null)}
          onSaved={onSaved}
        />
      )}
    </div>
  );
}
