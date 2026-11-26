import { AlignLeft, CircleDot, ListChecks, PenLine, Type } from "lucide-react";

export const QUESTION_TYPES = [
  { type: "text", label: "Kurzer Text", icon: Type },
  { type: "textarea", label: "Langer Text", icon: AlignLeft },
  { type: "choice", label: "Auswahl", icon: CircleDot },
  { type: "multi", label: "Mehrfachauswahl", icon: ListChecks },
  { type: "signature", label: "Unterschrift", icon: PenLine },
];

export const TYPE_META = Object.fromEntries(QUESTION_TYPES.map((t) => [t.type, t]));

export const newId = () => Math.random().toString(36).slice(2, 12);

export const newQuestion = (type) => ({
  id: newId(),
  type,
  label: type === "signature" ? "Unterschrift" : "",
  help: "",
  required: type === "signature",
  options: type === "choice" || type === "multi" ? ["", ""] : [],
});

export const emptyForm = () => ({ id: null, title: "", description: "", active: true, questions: [] });

export const toPayload = (f) => ({
  title: f.title.trim(),
  description: f.description.trim(),
  active: f.active,
  questions: f.questions.map((q) => ({
    ...q,
    label: q.label.trim(),
    help: q.help.trim(),
    options: q.options.map((o) => o.trim()).filter(Boolean),
  })),
});

export function validateForm(f) {
  if (!f.title.trim()) return "Bitte einen Titel eingeben";
  for (const [i, q] of f.questions.entries()) {
    if (!q.label.trim()) return `Frage ${i + 1}: Bitte den Fragetext eingeben`;
    if ((q.type === "choice" || q.type === "multi") && q.options.filter((o) => o.trim()).length < 2) {
      return `Frage ${i + 1}: Mindestens 2 Antwort-Möglichkeiten`;
    }
  }
  return "";
}
