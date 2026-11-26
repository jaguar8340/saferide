import { useEffect, useState } from "react";
import { CheckCircle2, Loader2, PenLine } from "lucide-react";
import { api, formatApiError } from "@/lib/api";

const fmtDateTime = (iso) =>
  iso ? new Date(iso).toLocaleString("de-CH", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "";

function AnswerValue({ item }) {
  const empty = <span className="italic text-[#a8a29e]">keine Antwort</span>;
  if (item.type === "signature") {
    return item.answer ? (
      <span className="inline-flex items-center gap-1.5 text-[#15803d] font-medium"><PenLine size={13} /> Unterschrieben (im PDF)</span>
    ) : empty;
  }
  if (item.type === "multi") {
    return item.answer.length ? (
      <span className="flex flex-wrap gap-1.5">
        {item.answer.map((v) => (
          <span key={v} className="text-xs font-medium bg-[#fff7ed] text-[#c2410c] px-2 py-0.5 rounded-full">{v}</span>
        ))}
      </span>
    ) : empty;
  }
  if (item.type === "choice") {
    return item.answer ? <span className="text-xs font-semibold bg-[#0f172a] text-white px-2 py-0.5 rounded-full">{item.answer}</span> : empty;
  }
  return item.answer ? <span className="whitespace-pre-line break-words">{item.answer}</span> : empty;
}

/** Ausgefüllte Antworten eines Formulars direkt im Admin (ohne PDF). */
export function FormAnswersPanel({ completed, testid }) {
  const [activeId, setActiveId] = useState(completed[0]?.id);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!activeId) return;
    let alive = true;
    setData(null);
    setError("");
    api.get(`/form-requests/${activeId}`)
      .then((r) => alive && setData(r.data))
      .catch((e) => alive && setError(formatApiError(e)));
    return () => { alive = false; };
  }, [activeId]);

  return (
    <div className="w-full mt-1 bg-white border border-[#ece8e1] rounded-xl p-4 animate-in fade-in slide-in-from-top-1 duration-200" data-testid={testid}>
      {completed.length > 1 && (
        <div className="flex flex-wrap gap-1.5 mb-3" data-testid={`${testid}-versions`}>
          {completed.map((r) => (
            <button key={r.id} type="button" onClick={() => setActiveId(r.id)}
              className={`text-[10px] font-semibold px-2.5 py-1 rounded-full border transition-colors ${
                r.id === activeId ? "bg-[#0f172a] border-[#0f172a] text-white" : "bg-white border-[#e7e5e4] text-[#57534e] hover:border-[#ff5a36]"
              }`}>
              {fmtDateTime(r.completed_at)}
            </button>
          ))}
        </div>
      )}
      {error ? (
        <p className="text-sm text-[#dc2626]">{error}</p>
      ) : !data ? (
        <Loader2 size={15} className="animate-spin text-[#ff5a36]" />
      ) : (
        <>
          <div className="flex items-center gap-1.5 text-[11px] text-[#78716c] mb-3">
            <CheckCircle2 size={12} className="text-[#15803d]" />
            Ausgefüllt am {fmtDateTime(data.completed_at)} von {data.target === "guardian" ? "Erziehungsberechtigte:r" : "Schüler:in"} ({data.recipient_email})
          </div>
          <dl className="divide-y divide-[#f3f0eb]">
            {data.items.map((it, i) => (
              <div key={it.id} className="py-2.5 grid grid-cols-1 sm:grid-cols-[minmax(0,2fr),minmax(0,3fr)] gap-1 sm:gap-4" data-testid={`${testid}-item-${i}`}>
                <dt className="text-xs font-semibold text-[#57534e]">{i + 1}. {it.label}</dt>
                <dd className="text-sm text-[#0f172a]"><AnswerValue item={it} /></dd>
              </div>
            ))}
          </dl>
        </>
      )}
    </div>
  );
}
