import CantonWappen from "@/components/site/CantonWappen";

const SHIELD_PATH = "M2 2H38V28C38 38 30 46 20 46C10 46 2 38 2 28Z";

function PlainShield({ fill, label, size, children }) {
  return (
    <svg
      viewBox="0 0 40 48"
      role="img"
      aria-label={label}
      className={`inline-block shrink-0 ${size}`}
    >
      <title>{label}</title>
      <path d={SHIELD_PATH} fill={fill} stroke="#0f172a" strokeWidth="1.5" />
      {children}
    </svg>
  );
}

/** Wappen pro Region-Bucket: echte Kantonswappen, Schweizer Schild für Übrige, grüner Haken für Fertige. */
export function RegionCrest({ region, size = "w-5 h-6" }) {
  if (["zh", "sg", "sz", "gr"].includes(region)) {
    return <CantonWappen code={region.toUpperCase()} size={size} />;
  }
  if (region === "done") {
    return (
      <PlainShield fill="#166534" label="Fertig ausgebildet" size={size}>
        <polyline points="11,23 18,30 29,15" fill="none" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
      </PlainShield>
    );
  }
  return (
    <PlainShield fill="#dc2626" label="Übrige Regionen" size={size}>
      <rect x="17" y="11" width="6" height="21" fill="#fff" />
      <rect x="9.5" y="18.5" width="21" height="6" fill="#fff" />
    </PlainShield>
  );
}

export function RegionTabs({ tabs, activeTab, counts, onSelect, searching }) {
  return (
    <div
      className="mb-5 grid grid-cols-3 md:grid-cols-6 gap-2"
      data-testid="admin-students-region-tabs"
    >
      {tabs.map((t, i) => {
        const active = activeTab === t.key;
        const count = counts[t.key] || 0;
        const dim = searching && count === 0;
        return (
          <button
            key={t.key}
            type="button"
            onClick={() => onSelect(t.key)}
            aria-pressed={active}
            data-testid={`admin-students-region-tab-${t.key}`}
            style={{ animationDelay: `${i * 40}ms` }}
            className={`relative flex flex-col md:flex-row items-start md:items-center gap-1.5 md:gap-2 rounded-xl border px-2.5 py-2 md:px-3 md:py-2.5 text-left animate-in fade-in slide-in-from-bottom-1 duration-300 fill-mode-both transition-[background-color,border-color,opacity,transform] active:scale-[0.97] ${
              active
                ? "bg-[#0f172a] border-[#0f172a] text-white shadow-[0_8px_20px_-10px_rgba(15,23,42,0.7)]"
                : "bg-white border-[#e7e5e4] text-[#0f172a] hover:border-[#ff5a36]"
            } ${dim ? "opacity-40" : ""}`}
          >
            <RegionCrest region={t.key} />
            <span className="w-full md:w-auto md:flex-1 truncate text-[10.5px] md:text-[11px] font-semibold tracking-wider uppercase leading-tight">
              {t.label}
            </span>
            {t.key !== "done" && (
              <span
                data-testid={`admin-students-region-count-${t.key}`}
                className={`absolute top-1.5 right-1.5 md:static inline-flex items-center justify-center min-w-[20px] h-[18px] px-1 rounded-full text-[10px] font-semibold ${
                  active
                    ? "bg-[#ff5a36] text-white"
                    : searching && count > 0
                      ? "bg-[#ff5a36]/15 text-[#c2410c]"
                      : "bg-[#f1f5f9] text-[#64748b]"
                }`}
              >
                {count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
