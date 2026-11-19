export const PAGE_LABELS = {
  "/": "Startseite",
  "/#about": "Über mich",
  "/#pricing": "Preise",
  "/#services": "Angebot",
  "/#contact": "Kontakt",
  "/uebermich": "Über mich",
  "/preise": "Preise",
  "/angebot": "Angebot",
  "/kontakt": "Kontakt",
  "/buchung": "Buchung",
  "/ablauf": "Ablauf zum Führerschein",
  "/ablauf-zum-fuehrerschein": "Ablauf zum Führerschein",
  "/vku": "VKU-Kurs",
  "/vku-unterricht": "VKU-Kurs",
  "/blog": "Blog",
  "/partner": "Partner",
  "/impressum": "Impressum",
  "/datenschutz": "Datenschutz",
};

export function pageLabel(path, title) {
  if (PAGE_LABELS[path]) return PAGE_LABELS[path];
  const t = (title || "").split(/\s[·|–-]\s/)[0].trim();
  return t && !/^safe ride$/i.test(t) ? t : path;
}

export const KIND_LABELS = {
  booking: "Buchungsanfragen",
  contact: "Kontaktformular",
  vku: "VKU-Anmeldungen",
};

export const CHANNEL_COLORS = {
  "Bezahlte Werbung": "#ff5a36",
  Suchmaschine: "#2563eb",
  "Soziale Medien": "#db2777",
  "Andere Website": "#7c3aed",
  Direkt: "#0f172a",
  "E-Mail": "#0d9488",
  Kampagne: "#ca8a04",
};

export const fmt = (n) => Number(n || 0).toLocaleString("de-CH");

export function fmtDuration(s) {
  const v = Math.round(s || 0);
  if (v < 60) return `${v} s`;
  const m = Math.floor(v / 60);
  return `${m} Min ${String(v % 60).padStart(2, "0")} s`;
}

export function delta(cur, prev) {
  if (!prev) return cur ? null : 0;
  return Math.round(((cur - prev) / prev) * 100);
}

const iso = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export const RANGES = [
  { id: "today", label: "Heute", days: 1 },
  { id: "7d", label: "7 Tage", days: 7 },
  { id: "30d", label: "30 Tage", days: 30 },
  { id: "90d", label: "90 Tage", days: 90 },
  { id: "365d", label: "12 Monate", days: 365 },
];

export function rangeDates(id) {
  const r = RANGES.find((x) => x.id === id) || RANGES[2];
  const end = new Date();
  const start = new Date();
  start.setDate(end.getDate() - (r.days - 1));
  return { start: iso(start), end: iso(end) };
}
