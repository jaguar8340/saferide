import { Check } from "lucide-react";
import { SignaturePad } from "./SignaturePad";

export const isAnswered = (q, v) => (q.type === "multi" ? Array.isArray(v) && v.length > 0 : !!(v && String(v).trim()));

export const missingRequired = (questions, answers) =>
  questions.filter((q) => q.required && !isAnswered(q, answers[q.id])).map((q) => q.id);

const fieldCls = (invalid) =>
  `w-full text-base bg-white border rounded-xl px-4 py-3 text-[#0f172a] placeholder:text-[#a8a29e] focus:outline-none focus:ring-4 transition-[border-color,box-shadow] ${
    invalid ? "border-[#dc2626] focus:ring-[#dc2626]/10" : "border-[#e2e8f0] focus:border-[#ff5a36] focus:ring-[#ff5a36]/10"
  }`;

function OptionButton({ selected, multi, label, onClick, testid }) {
  return (
    <button
      type="button"
      role={multi ? "checkbox" : "radio"}
      aria-checked={selected}
      onClick={onClick}
      data-testid={testid}
      className={`w-full min-h-[52px] flex items-center gap-3 text-left px-4 py-3 rounded-xl border-2 transition-[border-color,background-color] active:scale-[0.99] ${
        selected ? "border-[#ff5a36] bg-[#fff7ed]" : "border-[#e7e5e4] bg-white hover:border-[#fdba74]"
      }`}
    >
      <span className={`shrink-0 w-6 h-6 flex items-center justify-center border-2 transition-colors ${multi ? "rounded-[6px]" : "rounded-full"} ${
        selected ? "border-[#ff5a36] bg-[#ff5a36] text-white" : "border-[#cbd5e1] bg-white"
      }`}>
        {selected && (multi ? <Check size={14} strokeWidth={3} /> : <span className="w-2.5 h-2.5 rounded-full bg-white" />)}
      </span>
      <span className="text-base text-[#0f172a]">{label}</span>
    </button>
  );
}

function Answer({ q, value, onChange, invalid, idx }) {
  const tid = `form-q-${idx}`;
  if (q.type === "text") {
    return <input type="text" value={value || ""} onChange={(e) => onChange(e.target.value)} maxLength={1000}
      data-testid={`${tid}-input`} className={fieldCls(invalid)} enterKeyHint="next" />;
  }
  if (q.type === "textarea") {
    return <textarea rows={4} value={value || ""} onChange={(e) => onChange(e.target.value)} maxLength={10000}
      data-testid={`${tid}-input`} className={`${fieldCls(invalid)} resize-y min-h-[120px]`} />;
  }
  if (q.type === "choice" || q.type === "multi") {
    const multi = q.type === "multi";
    const sel = multi ? value || [] : value;
    return (
      <div className="space-y-2" role={multi ? "group" : "radiogroup"}>
        {q.options.map((o, i) => {
          const selected = multi ? sel.includes(o) : sel === o;
          const toggle = () => {
            if (!multi) return onChange(selected ? "" : o);
            onChange(selected ? sel.filter((x) => x !== o) : [...sel, o]);
          };
          return <OptionButton key={o} label={o} multi={multi} selected={selected} onClick={toggle} testid={`${tid}-option-${i}`} />;
        })}
      </div>
    );
  }
  return <SignaturePad onChange={onChange} invalid={invalid} testid={`${tid}-signature`} />;
}

/** Renders questions for filling in (public page, portal, admin preview). */
export function FormRenderer({ questions, answers, onChange, errors = [] }) {
  return (
    <div className="space-y-4">
      {questions.map((q, i) => {
        const invalid = errors.includes(q.id);
        return (
          <section
            key={q.id}
            id={`q-${q.id}`}
            data-testid={`form-q-${i}`}
            className={`bg-white rounded-2xl border p-5 sm:p-6 scroll-mt-24 transition-colors ${invalid ? "border-[#fca5a5]" : "border-[#ece8e1]"}`}
          >
            <div className="flex items-start gap-3 mb-3">
              <span className={`shrink-0 w-7 h-7 rounded-full text-xs font-bold flex items-center justify-center ${
                isAnswered(q, answers[q.id]) ? "bg-[#ff5a36] text-white" : "bg-[#f5f5f4] text-[#78716c]"
              }`}>
                {isAnswered(q, answers[q.id]) ? <Check size={14} strokeWidth={3} /> : i + 1}
              </span>
              <div className="min-w-0 pt-0.5">
                <h3 className="text-[17px] leading-snug font-semibold text-[#0f172a]">
                  {q.label}
                  {q.required && <span className="text-[#ff5a36] ml-1" aria-label="Pflichtfeld">*</span>}
                </h3>
                {q.help && <p className="text-sm text-[#78716c] mt-1 leading-relaxed whitespace-pre-line">{q.help}</p>}
                {q.type === "multi" && <p className="text-xs text-[#a8a29e] mt-1">Mehrere Antworten möglich</p>}
              </div>
            </div>
            <Answer q={q} idx={i} value={answers[q.id]} onChange={(v) => onChange(q.id, v)} invalid={invalid} />
            {invalid && <p className="text-xs text-[#dc2626] mt-2" data-testid={`form-q-${i}-error`}>Bitte ausfüllen</p>}
          </section>
        );
      })}
    </div>
  );
}
