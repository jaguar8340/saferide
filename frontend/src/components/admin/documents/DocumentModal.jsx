import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FileText, Loader2, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { api, formatApiError } from "@/lib/api";
import { ChipInput, FieldLabel, inputCls } from "./ChipInput";
import { formatBytes } from "./docUtils";

const ALLOWED = ["application/pdf", "image/jpeg", "image/jpg"];
const MAX_BYTES = 20 * 1024 * 1024;

/** Neue Datei hochladen oder bestehende bearbeiten (Titel, Kategorie, Fahrzeug, Bemerkung, Datei). */
export function DocumentModal({ doc, categories, vehicles, defaultCategory, onClose, onSaved }) {
  const isEdit = !!doc;
  const [title, setTitle] = useState(doc?.title || "");
  const [category, setCategory] = useState(doc?.category ?? defaultCategory ?? "");
  const [vehicle, setVehicle] = useState(doc?.vehicle || "");
  const [note, setNote] = useState(doc?.note || "");
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);

  const pickFile = (f) => {
    if (!f) return;
    if (!ALLOWED.includes(f.type)) return toast.error("Nur PDF und JPG erlaubt");
    if (f.size > MAX_BYTES) return toast.error("Datei zu gross (max. 20 MB)");
    setFile(f);
    if (!title.trim()) setTitle(f.name.replace(/\.[^.]+$/, ""));
  };

  const submit = async () => {
    if (!isEdit && !file) return toast.error("Bitte eine Datei auswählen");
    setBusy(true);
    const fields = { title: title.trim(), category: category.trim(), vehicle: vehicle.trim(), note: note.trim() };
    try {
      let r;
      if (isEdit) {
        r = await api.patch(`/documents/${doc.id}`, fields);
      } else {
        const fd = new FormData();
        fd.append("file", file);
        Object.entries(fields).forEach(([k, v]) => fd.append(k, v));
        r = await api.post("/documents", fd, { headers: { "Content-Type": "multipart/form-data" } });
      }
      toast.success(isEdit ? "Gespeichert" : "Datei hochgeladen");
      onSaved(r.data, !isEdit);
    } catch (e) {
      toast.error(formatApiError(e));
    } finally {
      setBusy(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 bg-[#0f172a]/50 backdrop-blur-[2px] z-50 flex items-end md:items-center justify-center md:p-4 animate-in fade-in duration-200"
      onClick={onClose}
      data-testid="documents-upload-modal"
    >
      <div
        className="bg-white w-full md:max-w-lg rounded-t-3xl md:rounded-3xl shadow-2xl max-h-[92vh] flex flex-col animate-in slide-in-from-bottom-6 md:slide-in-from-bottom-2 duration-300"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 md:px-6 py-4 border-b border-[#f1f5f9]">
          <h3 className="font-display text-2xl leading-none">{isEdit ? "Datei bearbeiten" : "Neue Datei"}</h3>
          <button type="button" onClick={onClose} aria-label="Schliessen" data-testid="documents-modal-close"
            className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-[#fafaf9] text-[#78716c]">
            <X size={16} />
          </button>
        </div>

        <div className="px-5 md:px-6 py-5 space-y-5 overflow-y-auto">
          <div>
            <FieldLabel htmlFor="doc-title">Titel</FieldLabel>
            <input id="doc-title" type="text" value={title} onChange={(e) => setTitle(e.target.value)}
              data-testid="documents-upload-title" placeholder="z. B. Fahrzeugausweis Opel Astra" className={inputCls} />
          </div>
          <ChipInput id="doc-category" label="Kategorie" value={category} onChange={setCategory}
            suggestions={categories} placeholder="z. B. Verträge, Versicherung …" testid="documents-upload-category" />
          <ChipInput id="doc-vehicle" label="Fahrzeug" optional value={vehicle} onChange={setVehicle}
            suggestions={vehicles} placeholder="Fahrzeug wählen oder eintippen" testid="documents-upload-vehicle" />
          <div>
            <FieldLabel htmlFor="doc-note">Bemerkungen</FieldLabel>
            <textarea id="doc-note" rows={3} value={note} onChange={(e) => setNote(e.target.value)}
              data-testid="documents-upload-note" placeholder="Optional …" className={`${inputCls} resize-none`} />
          </div>
          {!isEdit && <FileDrop file={file} onPick={pickFile} />}
        </div>

        <div className="px-5 md:px-6 py-4 bg-[#fafaf9] flex items-center justify-end gap-2 border-t border-[#f1f5f9] rounded-b-none md:rounded-b-3xl pb-[max(1rem,env(safe-area-inset-bottom))]">
          <button type="button" onClick={onClose}
            className="text-xs font-semibold tracking-widest uppercase text-[#78716c] hover:text-[#0f172a] px-4 py-2.5">
            Abbrechen
          </button>
          <button type="button" onClick={submit} disabled={busy || (!isEdit && !file)} data-testid="documents-upload-submit"
            className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-widest uppercase px-5 py-3 rounded-full bg-[#ff5a36] text-white hover:bg-[#e94418] disabled:bg-[#e7e5e4] disabled:text-[#a8a29e] transition-colors active:scale-[0.97]">
            {busy ? <Loader2 size={13} className="animate-spin" /> : !isEdit && <Upload size={13} />}
            {isEdit ? "Speichern" : "Hochladen"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function FileDrop({ file, onPick }) {
  const ref = useRef(null);
  const [over, setOver] = useState(false);
  return (
    <div>
      <FieldLabel>Datei · PDF oder JPG · max. 20 MB</FieldLabel>
      <input ref={ref} type="file" accept="application/pdf,image/jpeg,image/jpg" className="hidden"
        onChange={(e) => onPick(e.target.files?.[0])} data-testid="documents-upload-file" />
      <button
        type="button"
        onClick={() => ref.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); onPick(e.dataTransfer.files?.[0]); }}
        data-testid="documents-upload-dropzone"
        className={`w-full flex items-center gap-3 border-2 border-dashed rounded-2xl px-4 py-4 text-left transition-colors ${
          file ? "border-[#16a34a]/50 bg-[#f0fdf4]" : over ? "border-[#ff5a36] bg-[#fff7ed]" : "border-[#e2e8f0] bg-[#fbf9f6] hover:border-[#ff5a36]"
        }`}
      >
        <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${file ? "bg-[#16a34a] text-white" : "bg-white text-[#ff5a36] border border-[#e7e5e4]"}`}>
          {file ? <FileText size={16} /> : <Upload size={16} />}
        </span>
        <span className="min-w-0">
          <span className="block text-sm font-semibold text-[#0f172a] truncate" data-testid="documents-upload-filename">
            {file ? file.name : "Datei auswählen"}
          </span>
          <span className="block text-[11px] text-[#78716c]">
            {file ? `${formatBytes(file.size)} · antippen zum Ersetzen` : "Foto aufnehmen, aus Fotos oder Dateien wählen"}
          </span>
        </span>
      </button>
    </div>
  );
}
