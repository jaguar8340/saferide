import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, ChevronDown, ClipboardList, Copy, Eye, FileText, Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { api, formatApiError } from "@/lib/api";
import { FileLink } from "@/components/FileLink";
import { FormAnswersPanel } from "./FormAnswersPanel";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString("de-CH", { day: "2-digit", month: "2-digit", year: "numeric" }) : "");

function StatusPill({ req }) {
  if (!req) return <span className="text-[10px] font-semibold uppercase tracking-wider text-[#a8a29e] bg-[#f5f5f4] px-2 py-1 rounded-full">Nicht gesendet</span>;
  if (req.status === "completed") {
    return (
      <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#15803d] bg-[#dcfce7] px-2 py-1 rounded-full">
        <CheckCircle2 size={11} /> Ausgefüllt {fmtDate(req.completed_at)}
      </span>
    );
  }
  return (
    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#b45309] bg-[#fef3c7] px-2 py-1 rounded-full" title={`Gesendet an ${req.recipient_email}`}>
      Ausstehend · {fmtDate(req.sent_at)}
    </span>
  );
}

function SendButton({ student, onSend, busy, testid }) {
  const cls = "inline-flex items-center gap-1.5 text-[10px] font-semibold tracking-widest uppercase bg-[#0f172a] text-white px-3.5 py-2 rounded-full hover:opacity-90 disabled:bg-[#e7e5e4] disabled:text-[#a8a29e] disabled:cursor-not-allowed";
  const icon = busy ? <Loader2 size={11} className="animate-spin" /> : <Send size={11} />;
  if (!student.guardian_email) {
    return <button type="button" onClick={() => onSend("student")} disabled={busy || !student.email} data-testid={testid} className={cls}>{icon} Senden</button>;
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" disabled={busy} data-testid={testid} className={cls}>{icon} Senden <ChevronDown size={11} /></button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-[240px]">
        <DropdownMenuItem disabled={!student.email} onSelect={() => onSend("student")} data-testid={`${testid}-student`}>
          <div><div className="text-sm font-medium">An Schüler:in</div><div className="text-[11px] text-[#78716c]">{student.email || "keine E-Mail"}</div></div>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => onSend("guardian")} data-testid={`${testid}-guardian`}>
          <div><div className="text-sm font-medium">An Erziehungsberechtigte:n</div><div className="text-[11px] text-[#78716c]">{student.guardian_email}</div></div>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Schüler → Übersicht: Formulare senden, Status (ausstehend/ausgefüllt) und PDF. */
export function StudentFormsSection({ student }) {
  const [forms, setForms] = useState(null);
  const [requests, setRequests] = useState([]);
  const [busy, setBusy] = useState(null);
  const [openAnswers, setOpenAnswers] = useState(null);

  const load = useCallback(async () => {
    try {
      const [f, r] = await Promise.all([api.get("/forms"), api.get(`/students/${student.id}/form-requests`)]);
      setForms((f.data || []).filter((x) => x.active));
      setRequests(r.data || []);
    } catch {
      setForms([]);
    }
  }, [student.id]);
  useEffect(() => { load(); }, [load]);

  const send = async (form, target) => {
    setBusy(form.id);
    try {
      const r = await api.post(`/forms/${form.id}/send/${student.id}`, null, { params: { target } });
      if (r.data.sent) toast.success(`„${form.title}“ an ${r.data.email} gesendet`);
      else toast.message("Link erstellt", { description: r.data.detail });
      await load();
    } catch (e) {
      toast.error(formatApiError(e));
    } finally {
      setBusy(null);
    }
  };

  const copy = (url) => navigator.clipboard?.writeText(url).then(() => toast.success("Link kopiert"), () => toast.message("Link", { description: url }));

  if (forms === null) return null;
  return (
    <div data-testid="student-forms-section" className="bg-white border border-[#e7e5e4] rounded-2xl p-5 md:p-6 space-y-3 mt-4">
      <div className="flex items-center gap-2 mb-1">
        <ClipboardList size={16} className="text-[#ff5a36]" />
        <h3 className="font-display text-lg">Formulare</h3>
      </div>
      {forms.length === 0 ? (
        <p className="text-sm text-[#78716c]" data-testid="student-forms-empty">Noch keine aktiven Formulare – im Menü unter „Formulare“ erstellen.</p>
      ) : forms.map((f) => {
        const mine = requests.filter((r) => r.form_id === f.id);
        const completed = mine.filter((r) => r.status === "completed");
        const done = completed[0];
        const showing = openAnswers === f.id;
        const req = mine.find((r) => r.status !== "completed") || done;
        return (
          <div key={f.id} data-testid={`student-form-row-${f.id}`}
            className="flex flex-wrap items-center gap-x-3 gap-y-2 bg-[#fafaf9] border border-[#f3f0eb] rounded-xl px-4 py-3">
            <div className="flex-1 min-w-[160px]">
              <div className="text-sm font-semibold text-[#0f172a] truncate">{f.title}</div>
              <div className="text-[11px] text-[#78716c] truncate">
                {req ? `${req.target === "guardian" ? "Erziehungsberechtigte:r" : "Schüler:in"} · ${req.recipient_email}` : `${f.questions.length} Fragen`}
              </div>
            </div>
            <span data-testid={`student-form-status-${f.id}`}><StatusPill req={req} /></span>
            {req?.status === "pending" && req.fill_url && (
              <button type="button" onClick={() => copy(req.fill_url)} title="Link kopieren" data-testid={`student-form-copy-${f.id}`}
                className="w-8 h-8 flex items-center justify-center rounded-full text-[#57534e] hover:bg-white"><Copy size={13} /></button>
            )}
            {done && (
              <button type="button" onClick={() => setOpenAnswers(showing ? null : f.id)} aria-expanded={showing}
                data-testid={`student-form-answers-${f.id}`}
                className={`inline-flex items-center gap-1.5 text-[10px] font-semibold tracking-widest uppercase px-3 py-2 rounded-full border transition-colors ${
                  showing ? "bg-[#ff5a36] border-[#ff5a36] text-white" : "bg-white border-[#e7e5e4] text-[#0f172a] hover:border-[#0f172a]"
                }`}>
                <Eye size={11} /> Antworten
              </button>
            )}
            {done?.pdf_url && (
              <FileLink href={done.pdf_url} label={f.title} data-testid={`student-form-pdf-${f.id}`}
                title={`Ausgefüllt am ${fmtDate(done.completed_at)}`}
                className="inline-flex items-center gap-1.5 text-[10px] font-semibold tracking-widest uppercase text-[#0f172a] border border-[#e7e5e4] bg-white px-3 py-2 rounded-full hover:border-[#0f172a]">
                <FileText size={11} /> PDF
              </FileLink>
            )}
            <SendButton student={student} busy={busy === f.id} onSend={(t) => send(f, t)} testid={`student-form-send-${f.id}`} />
            {showing && <FormAnswersPanel completed={completed} testid={`student-form-answers-panel-${f.id}`} />}
          </div>
        );
      })}
    </div>
  );
}
