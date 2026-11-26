import { useEffect, useMemo, useState } from "react";
import { ClipboardList, Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { api, formatApiError } from "@/lib/api";
import { FormEditor } from "./forms/FormEditor";
import { emptyForm, toPayload, validateForm } from "./forms/formTypes";

const snapshot = (f) => JSON.stringify(f ? toPayload(f) : null);

/** Admin → Formulare: Fragebögen erstellen, die beim Schüler versendet werden können. */
export default function FormsManager() {
  const [forms, setForms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState(null);
  const [saved, setSaved] = useState("null");
  const [saving, setSaving] = useState(false);
  const dirty = useMemo(() => !!draft && snapshot(draft) !== saved, [draft, saved]);

  const load = async () => {
    try {
      const r = await api.get("/forms");
      setForms(r.data || []);
      return r.data || [];
    } catch (e) {
      toast.error(formatApiError(e));
      return [];
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, []);

  const open = (f) => {
    if (dirty && !window.confirm("Ungespeicherte Änderungen verwerfen?")) return;
    const copy = f ? JSON.parse(JSON.stringify(f)) : emptyForm();
    setDraft(copy);
    setSaved(f ? snapshot(copy) : "null");
  };

  const save = async () => {
    const err = validateForm(draft);
    if (err) return toast.error(err);
    setSaving(true);
    try {
      const body = toPayload(draft);
      const r = draft.id ? await api.patch(`/forms/${draft.id}`, body) : await api.post("/forms", body);
      setDraft(r.data);
      setSaved(snapshot(r.data));
      await load();
      toast.success("Formular gespeichert");
    } catch (e) {
      toast.error(formatApiError(e));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!window.confirm(`Formular „${draft.title}“ löschen? Bereits ausgefüllte PDFs bleiben beim Schüler gespeichert.`)) return;
    try {
      await api.delete(`/forms/${draft.id}`);
      setDraft(null);
      setSaved("null");
      await load();
      toast.success("Formular gelöscht");
    } catch (e) {
      toast.error(formatApiError(e));
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-[280px,1fr] gap-5 items-start" data-testid="admin-forms">
      <aside className={`${draft ? "hidden md:block" : ""} space-y-3 md:sticky md:top-4`}>
        <div className="flex items-center gap-2">
          <ClipboardList size={17} className="text-[#ff5a36]" />
          <h2 className="font-display text-2xl leading-none">Formulare</h2>
          <button type="button" onClick={() => open(null)} data-testid="forms-new"
            className="ml-auto inline-flex items-center gap-1.5 bg-[#ff5a36] hover:bg-[#e94418] text-white text-xs font-semibold px-3.5 py-2 rounded-full transition-colors active:scale-[0.97]">
            <Plus size={13} /> Neu
          </button>
        </div>
        <p className="text-xs text-[#78716c] leading-relaxed">
          Erstellte Formulare senden Sie beim Schüler unter <strong>Übersicht</strong>. Ausgefüllte Formulare landen als PDF in seinen Dokumenten.
        </p>
        {loading ? (
          <Loader2 size={16} className="animate-spin text-[#ff5a36]" />
        ) : forms.length === 0 ? (
          <div className="border-2 border-dashed border-[#e7e5e4] rounded-2xl p-6 text-center text-sm text-[#78716c]" data-testid="forms-empty">
            Noch keine Formulare.
          </div>
        ) : (
          <ul className="space-y-2" data-testid="forms-list">
            {forms.map((f) => (
              <li key={f.id}>
                <button type="button" onClick={() => open(f)} data-testid={`forms-item-${f.id}`}
                  className={`w-full text-left rounded-2xl border p-3.5 transition-colors ${
                    draft?.id === f.id ? "bg-[#0f172a] border-[#0f172a] text-white" : "bg-white border-[#e7e5e4] hover:border-[#ff5a36]"
                  }`}>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm truncate flex-1">{f.title}</span>
                    {!f.active && <span className="text-[9px] font-semibold uppercase tracking-wider bg-[#f5f5f4] text-[#78716c] px-1.5 py-0.5 rounded">inaktiv</span>}
                  </div>
                  <div className={`text-[11px] mt-1 ${draft?.id === f.id ? "text-white/60" : "text-[#78716c]"}`}>
                    {f.questions.length} Fragen · {f.stats.pending} ausstehend · {f.stats.completed} ausgefüllt
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </aside>
      <section className={draft ? "" : "hidden md:block"}>
        {draft ? (
          <FormEditor form={draft} setForm={setDraft} dirty={dirty} saving={saving} onSave={save} onDelete={remove}
            onBack={() => {
              if (dirty && !window.confirm("Ungespeicherte Änderungen verwerfen?")) return;
              setDraft(null);
              setSaved("null");
            }} />
        ) : (
          <div className="border-2 border-dashed border-[#e7e5e4] rounded-2xl p-12 text-center text-sm text-[#78716c]">
            Formular links auswählen oder ein neues erstellen.
          </div>
        )}
      </section>
    </div>
  );
}
