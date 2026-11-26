import { useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, Eye, Loader2, Save, Trash2, X } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { FormRenderer } from "@/components/forms/FormRenderer";
import { QuestionEditor } from "./QuestionEditor";
import { QUESTION_TYPES, newQuestion } from "./formTypes";

const inputCls =
  "w-full text-[15px] md:text-sm bg-[#fbf9f6] border border-[#e2e8f0] rounded-xl px-4 py-2.5 focus:outline-none focus:border-[#ff5a36] focus:bg-white transition-colors";

function Preview({ form, onClose }) {
  const [answers, setAnswers] = useState({});
  return createPortal(
    <div className="fixed inset-0 z-50 bg-[#0f172a]/50 backdrop-blur-[2px] flex items-end md:items-center justify-center md:p-6" onClick={onClose}>
      <div className="bg-[#f7f5f0] w-full md:max-w-2xl max-h-[92vh] rounded-t-3xl md:rounded-3xl flex flex-col animate-in slide-in-from-bottom-6 duration-300"
        onClick={(e) => e.stopPropagation()} data-testid="forms-preview">
        <div className="flex items-center gap-3 px-5 py-4 border-b border-[#ece8e1]">
          <Eye size={15} className="text-[#ff5a36]" />
          <span className="text-[10px] font-semibold tracking-widest uppercase text-[#78716c]">Vorschau – so sieht es der Schüler</span>
          <button type="button" onClick={onClose} aria-label="Schliessen" data-testid="forms-preview-close"
            className="ml-auto w-9 h-9 flex items-center justify-center rounded-full hover:bg-white"><X size={16} /></button>
        </div>
        <div className="overflow-y-auto px-4 sm:px-6 py-6">
          <h2 className="font-display text-3xl leading-tight">{form.title || "Ohne Titel"}</h2>
          {form.description && <p className="text-[15px] text-[#57534e] mt-3 whitespace-pre-line">{form.description}</p>}
          <div className="mt-6">
            <FormRenderer questions={form.questions.map((q) => ({ ...q, options: q.options.filter((o) => o.trim()) }))}
              answers={answers} onChange={(id, v) => setAnswers((a) => ({ ...a, [id]: v }))} />
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

export function FormEditor({ form, setForm, dirty, saving, onSave, onDelete, onBack }) {
  const [preview, setPreview] = useState(false);
  const qs = form.questions;
  const update = (i, patch) => setForm({ ...form, questions: qs.map((q, j) => (j === i ? { ...q, ...patch } : q)) });
  const move = (i, d) => {
    const next = [...qs];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    setForm({ ...form, questions: next });
  };
  const add = (type) => {
    setForm({ ...form, questions: [...qs, newQuestion(type)] });
    setTimeout(() => window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" }), 50);
  };

  return (
    <div className="space-y-4 pb-24 md:pb-0" data-testid="forms-editor">
      <div className="flex items-center gap-2">
        <button type="button" onClick={onBack} className="md:hidden w-9 h-9 flex items-center justify-center rounded-full hover:bg-white" aria-label="Zurück" data-testid="forms-editor-back">
          <ArrowLeft size={16} />
        </button>
        <h2 className="font-display text-xl truncate">{form.id ? "Formular bearbeiten" : "Neues Formular"}</h2>
        {dirty && <span className="text-[10px] font-semibold text-[#b45309] bg-[#fef3c7] px-2 py-0.5 rounded-full" data-testid="forms-editor-dirty">nicht gespeichert</span>}
      </div>

      <div className="bg-white border border-[#e7e5e4] rounded-2xl p-4 md:p-5 space-y-3">
        <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Titel, z. B. Gesundheitsfragebogen"
          data-testid="forms-title" className={`${inputCls} font-display text-lg`} />
        <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })}
          placeholder="Einleitung für den Schüler (optional)" data-testid="forms-description" className={`${inputCls} resize-none`} />
        <label className="flex items-center gap-2.5 cursor-pointer w-fit">
          <Switch checked={form.active} onCheckedChange={(v) => setForm({ ...form, active: v })} data-testid="forms-active" />
          <span className="text-sm text-[#334155]">Aktiv – kann an Schüler gesendet werden</span>
        </label>
      </div>

      {qs.length === 0 && (
        <div className="border-2 border-dashed border-[#e7e5e4] rounded-2xl p-8 text-center text-sm text-[#78716c]" data-testid="forms-no-questions">
          Noch keine Fragen – unten eine Antwort-Art wählen.
        </div>
      )}
      {qs.map((q, i) => (
        <QuestionEditor key={q.id} q={q} idx={i} total={qs.length} onChange={(p) => update(i, p)}
          onMove={(d) => move(i, d)} onRemove={() => setForm({ ...form, questions: qs.filter((_, j) => j !== i) })} />
      ))}

      <div className="bg-[#0f172a] rounded-2xl p-4" data-testid="forms-add-question">
        <div className="text-[10px] font-semibold tracking-widest uppercase text-white/60 mb-2.5">Frage hinzufügen</div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {QUESTION_TYPES.map((t) => (
            <button key={t.type} type="button" onClick={() => add(t.type)} data-testid={`forms-add-${t.type}`}
              className="flex items-center sm:flex-col sm:justify-center gap-2 sm:gap-1.5 text-left sm:text-center bg-white/5 hover:bg-[#ff5a36] text-white rounded-xl px-3 py-2.5 sm:py-3 transition-colors active:scale-[0.97]">
              <t.icon size={15} />
              <span className="text-xs font-semibold">{t.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="fixed md:static bottom-0 inset-x-0 z-30 bg-white/95 md:bg-transparent backdrop-blur md:backdrop-blur-none border-t md:border-0 border-[#e7e5e4] px-4 md:px-0 py-3 md:py-0 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:pb-0 flex items-center gap-2">
        {form.id && (
          <button type="button" onClick={onDelete} data-testid="forms-delete"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#dc2626] px-3 py-2.5 rounded-full hover:bg-[#fef2f2]">
            <Trash2 size={13} /> <span className="hidden sm:inline">Löschen</span>
          </button>
        )}
        <button type="button" onClick={() => setPreview(true)} disabled={!qs.length} data-testid="forms-preview-open"
          className="ml-auto inline-flex items-center gap-1.5 text-xs font-semibold tracking-widest uppercase text-[#0f172a] border border-[#e7e5e4] bg-white px-4 py-2.5 rounded-full hover:border-[#0f172a] disabled:opacity-40">
          <Eye size={13} /> Vorschau
        </button>
        <button type="button" onClick={onSave} disabled={saving || !dirty} data-testid="forms-save"
          className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-widest uppercase text-white bg-[#ff5a36] hover:bg-[#e94418] px-5 py-2.5 rounded-full disabled:bg-[#e7e5e4] disabled:text-[#a8a29e] transition-colors">
          {saving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />} Speichern
        </button>
      </div>
      {preview && <Preview form={form} onClose={() => setPreview(false)} />}
    </div>
  );
}
