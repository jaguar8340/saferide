import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { AlertTriangle, CheckCircle2, Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { api, formatApiError } from "@/lib/api";
import { FormRenderer, isAnswered, missingRequired } from "@/components/forms/FormRenderer";

function Shell({ data, children }) {
  return (
    <main className="min-h-[100dvh] bg-[#f7f5f0] text-[#0f172a]" data-testid="form-fill-page">
      <header className="bg-white/90 backdrop-blur-md border-b border-[#ece8e1] sticky top-0 z-20 pt-[env(safe-area-inset-top)]">
        <div className="max-w-2xl mx-auto px-5 h-14 flex items-center gap-3">
          {data?.logo_url ? (
            <img src={data.logo_url} alt={data.business_name} className="h-7 w-auto object-contain" />
          ) : (
            <span className="font-display text-lg">Safe<span className="text-[#ff5a36]">Ride</span></span>
          )}
          <span className="ml-auto text-[11px] text-[#78716c] truncate">{data?.business_name}</span>
        </div>
      </header>
      <div className="max-w-2xl mx-auto px-4 sm:px-5 py-6 sm:py-10">{children}</div>
    </main>
  );
}

function Message({ icon: Icon, tone, title, text, testid }) {
  return (
    <div className="bg-white rounded-3xl border border-[#ece8e1] p-8 sm:p-10 text-center animate-in fade-in zoom-in-95 duration-300" data-testid={testid}>
      <div className={`w-16 h-16 mx-auto rounded-full flex items-center justify-center ${tone}`}>
        <Icon size={30} />
      </div>
      <h1 className="font-display text-2xl sm:text-3xl mt-5">{title}</h1>
      <p className="text-[15px] text-[#57534e] mt-3 leading-relaxed">{text}</p>
    </div>
  );
}

export default function FormFill() {
  const { token } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [answers, setAnswers] = useState({});
  const [errors, setErrors] = useState([]);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    api.get(`/forms-public/${token}`)
      .then((r) => setData(r.data))
      .catch((e) => setError(formatApiError(e)));
  }, [token]);

  const questions = useMemo(() => data?.form?.questions || [], [data]);
  const answered = questions.filter((q) => isAnswered(q, answers[q.id])).length;
  const guardian = data?.target === "guardian";

  const change = (qid, v) => {
    setAnswers((a) => ({ ...a, [qid]: v }));
    if (errors.includes(qid)) setErrors((er) => er.filter((x) => x !== qid));
  };

  const submit = async () => {
    const missing = missingRequired(questions, answers);
    if (missing.length) {
      setErrors(missing);
      document.getElementById(`q-${missing[0]}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      toast.error(`Bitte noch ${missing.length} Pflichtfeld${missing.length === 1 ? "" : "er"} ausfüllen`);
      return;
    }
    setBusy(true);
    try {
      await api.post(`/forms-public/${token}`, { answers });
      setDone(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      toast.error(formatApiError(e));
    } finally {
      setBusy(false);
    }
  };

  if (error) {
    return <Shell data={data}><Message icon={AlertTriangle} tone="bg-[#fef3c7] text-[#b45309]" title="Link nicht gültig" text={error} testid="form-fill-error" /></Shell>;
  }
  if (!data) {
    return <Shell><div className="flex justify-center py-24"><Loader2 className="animate-spin text-[#ff5a36]" size={26} /></div></Shell>;
  }
  if (done || data.completed) {
    return (
      <Shell data={data}>
        <Message icon={CheckCircle2} tone="bg-[#dcfce7] text-[#15803d]" testid="form-fill-done"
          title={done ? (guardian ? "Vielen Dank!" : `Danke, ${data.student_first_name}!`) : "Bereits ausgefüllt"}
          text={done
            ? `Die Antworten zu «${data.form.title}» wurden sicher übermittelt. ${guardian ? "Sie können" : "Du kannst"} dieses Fenster jetzt schliessen.`
            : `Das Formular «${data.form.title}» wurde bereits abgeschickt. Vielen Dank!`} />
      </Shell>
    );
  }

  return (
    <Shell data={data}>
      <div className="mb-6 animate-in fade-in slide-in-from-bottom-2 duration-500">
        <div className="text-[11px] font-semibold tracking-[0.2em] uppercase text-[#ff5a36]">
          Formular {guardian ? `für ${data.student_name}` : ""}
        </div>
        <h1 className="font-display text-3xl sm:text-4xl leading-tight mt-2" data-testid="form-fill-title">{data.form.title}</h1>
        {data.form.description && (
          <p className="text-[15px] text-[#57534e] mt-3 leading-relaxed whitespace-pre-line">{data.form.description}</p>
        )}
        <p className="text-xs text-[#a8a29e] mt-3">Felder mit <span className="text-[#ff5a36]">*</span> sind Pflicht.</p>
      </div>

      <FormRenderer questions={questions} answers={answers} onChange={change} errors={errors} />

      <div className="h-28" />
      <div className="fixed bottom-0 inset-x-0 z-20 bg-white/95 backdrop-blur-md border-t border-[#ece8e1] pb-[env(safe-area-inset-bottom)]">
        <div className="max-w-2xl mx-auto px-4 sm:px-5 py-3 flex items-center gap-4">
          <div className="flex-1 min-w-0">
            <div className="text-xs text-[#57534e] tabular-nums" data-testid="form-fill-progress">{answered} von {questions.length} beantwortet</div>
            <div className="mt-1.5 h-1.5 rounded-full bg-[#f1f0ec] overflow-hidden">
              <div className="h-full bg-[#ff5a36] rounded-full transition-[width] duration-500"
                style={{ width: `${questions.length ? (answered / questions.length) * 100 : 0}%` }} />
            </div>
          </div>
          <button type="button" onClick={submit} disabled={busy} data-testid="form-fill-submit"
            className="shrink-0 inline-flex items-center gap-2 bg-[#ff5a36] hover:bg-[#e94418] text-white text-sm font-semibold px-6 h-12 rounded-full transition-[background-color,transform] active:scale-[0.97] disabled:opacity-60">
            {busy ? <Loader2 size={16} className="animate-spin" /> : <Send size={15} />}
            Absenden
          </button>
        </div>
      </div>
    </Shell>
  );
}
