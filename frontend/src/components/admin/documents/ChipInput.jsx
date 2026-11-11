export function FieldLabel({ children, htmlFor }) {
  return (
    <label
      htmlFor={htmlFor}
      className="text-[10px] font-semibold tracking-widest uppercase text-[#475569] block mb-1.5"
    >
      {children}
    </label>
  );
}

export const inputCls =
  "w-full text-[15px] md:text-sm bg-[#fbf9f6] border border-[#e2e8f0] rounded-xl px-4 py-2.5 focus:outline-none focus:border-[#ff5a36] focus:bg-white transition-colors";

/** Free-text input with tappable suggestion chips (works well on iPhone, unlike <datalist>). */
export function ChipInput({ id, label, optional, value, onChange, suggestions, placeholder, testid }) {
  return (
    <div>
      <FieldLabel htmlFor={id}>
        {label}
        {optional && <span className="normal-case tracking-normal font-medium text-[#a8a29e]"> · optional</span>}
      </FieldLabel>
      <input
        id={id}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete="off"
        data-testid={testid}
        className={inputCls}
      />
      {suggestions.length > 0 && (
        <div className="mt-2 flex gap-1.5 overflow-x-auto no-scrollbar md:flex-wrap pb-0.5">
          {suggestions.map((s, i) => {
            const active = value.trim().toLowerCase() === s.toLowerCase();
            return (
              <button
                key={s}
                type="button"
                onClick={() => onChange(active ? "" : s)}
                data-testid={`${testid}-chip-${i}`}
                className={`shrink-0 text-xs px-3 py-1.5 rounded-full border transition-colors ${
                  active
                    ? "bg-[#0f172a] border-[#0f172a] text-white"
                    : "bg-white border-[#e7e5e4] text-[#334155] hover:border-[#ff5a36]"
                }`}
              >
                {s}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
