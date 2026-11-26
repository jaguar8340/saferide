/**
 * AdminStudentDetail — full-page view for one student. Six sub-tabs:
 *   1. Übersicht          – headline info + editable master data + Portal-Zugang
 *   2. Schülerblatt       – the main Fahrkontrolle matrix module
 *   3. Fahrstunden        – flat list of lessons with autosave
 *   4. Rechnungen         – invoice CRUD with status pills
 *   5. Aktivitäten        – auto-logged read-only audit trail
 *   6. Dokumente          – file uploads scoped to the student
 */
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  Loader2,
  ArrowLeft,
  UserRound,
  Save,
  Calendar as CalendarIcon,
  Receipt,
  Activity,
  FolderOpen,
  ClipboardList,
  LayoutDashboard,
  Send,
  Copy,
  Check,
  ShieldCheck,
  Clock,
  AlertCircle,
  ShieldAlert,
  CheckCircle2,
  RotateCcw,
  Ticket,
} from "lucide-react";
import { toast } from "sonner";
import { api, formatApiError } from "@/lib/api";
import FahrkontrolleTab from "@/components/admin/students/FahrkontrolleTab";
import LessonsTab from "@/components/admin/students/LessonsTab";
import InvoicesTab from "@/components/admin/students/InvoicesTab";
import ActivitiesTab from "@/components/admin/students/ActivitiesTab";
import DocumentsTab from "@/components/admin/students/DocumentsTab";
import { StudentFormsSection } from "@/components/admin/students/StudentFormsSection";

/** Return years between an ISO birthdate (YYYY-MM-DD) and today.
 *  Returns null when input is missing/invalid. */
function ageFromBirthdate(iso) {
  if (!iso || typeof iso !== "string") return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return null;
  const [_, y, mo, d] = m;
  const bd = new Date(Number(y), Number(mo) - 1, Number(d));
  if (Number.isNaN(bd.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - bd.getFullYear();
  const beforeBirthday =
    now.getMonth() < bd.getMonth() ||
    (now.getMonth() === bd.getMonth() && now.getDate() < bd.getDate());
  if (beforeBirthday) age -= 1;
  return age;
}

/** Format an ISO timestamp (or date) to `DD.MM.YYYY` for German UI display.
 *  Returns "—" for null/invalid input. */
function formatDateDMY(iso) {
  if (!iso || typeof iso !== "string") return "—";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? `${m[3]}.${m[2]}.${m[1]}` : "—";
}

const SUB_TABS = [
  { id: "overview",     icon: LayoutDashboard, label: "Übersicht" },
  { id: "fahrkontrolle",icon: ClipboardList,   label: "Schülerblatt" },
  { id: "lessons",      icon: CalendarIcon,    label: "Fahrstunden" },
  { id: "invoices",     icon: Receipt,         label: "Rechnungen" },
  { id: "activities",   icon: Activity,        label: "Aktivitäten" },
  { id: "documents",    icon: FolderOpen,      label: "Dokumente" },
];

export default function AdminStudentDetail() {
  const { studentId } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [student, setStudent] = useState(null);
  // Initialize the active sub-tab from the ?tab=... query param so deep
  // links (e.g. /admin/students/{id}?tab=invoices) work on first paint.
  const validIds = SUB_TABS.map((t) => t.id);
  const initialTab = validIds.includes(searchParams.get("tab"))
    ? searchParams.get("tab")
    : "fahrkontrolle";
  const [tab, setTab] = useState(initialTab);
  const [saving, setSaving] = useState(false);

  const changeTab = (next) => {
    setTab(next);
    // Keep the URL in sync so refresh / back-forward preserves the tab.
    const params = new URLSearchParams(searchParams);
    params.set("tab", next);
    setSearchParams(params, { replace: true });
  };

  const load = async () => {
    try {
      const r = await api.get(`/students/${studentId}`);
      setStudent(r.data);
    } catch (e) {
      toast.error(formatApiError(e));
      navigate("/admin?tab=students");
    }
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    load();
  }, [studentId]);

  const saveField = async (field, value) => {
    if (!student) return;
    if (student[field] === value) return;
    setSaving(true);
    try {
      const r = await api.patch(`/students/${studentId}`, { [field]: value });
      setStudent(r.data);
    } catch (e) {
      toast.error(formatApiError(e));
    } finally {
      setSaving(false);
    }
  };

  const toggleArchive = async () => {
    if (!student) return;
    const willArchive = !student.archived;
    if (willArchive) {
      // Ask for exam date (default = today) when archiving.
      const today = new Date().toISOString().slice(0, 10);
      const isoDate = window.prompt(
        `Prüfungsdatum von ${student.first_name} ${student.last_name} (YYYY-MM-DD)?\n\nDer Schüler wird ins Archiv "Fertige" verschoben. Alle Daten und Unterlagen bleiben erhalten.`,
        today,
      );
      if (!isoDate) return;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate.trim())) {
        toast.error("Bitte Datum im Format YYYY-MM-DD eingeben");
        return;
      }
      setSaving(true);
      try {
        const r = await api.patch(`/students/${studentId}`, {
          archived: true,
          passed_date: isoDate.trim(),
        });
        setStudent(r.data);
        toast.success(`✓ ${student.first_name} ins Archiv verschoben`);
      } catch (e) {
        toast.error(formatApiError(e));
      } finally {
        setSaving(false);
      }
    } else {
      // Un-archive – ask for confirmation.
      if (!window.confirm(
        `Möchtest du ${student.first_name} ${student.last_name} wieder reaktivieren? Der Schüler landet zurück in seinem regulären Region-Tab.`,
      )) return;
      setSaving(true);
      try {
        const r = await api.patch(`/students/${studentId}`, {
          archived: false,
          passed_date: "",
        });
        setStudent(r.data);
        toast.success(`↩ ${student.first_name} reaktiviert`);
      } catch (e) {
        toast.error(formatApiError(e));
      } finally {
        setSaving(false);
      }
    }
  };

  if (!student) {
    return (
      <div className="min-h-screen bg-[#fafaf9] flex items-center justify-center">
        <Loader2 className="animate-spin text-[#78716c]" size={22} />
      </div>
    );
  }

  return (
    <div
      className="min-h-screen bg-[#fafaf9] text-[#0f172a]"
      data-testid="admin-student-detail"
    >
      {/* Header (same style as AdminDashboard) */}
      <header className="border-b border-[#e7e5e4] bg-white px-4 md:px-8 py-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            to="/admin?tab=students"
            data-testid="admin-student-back"
            className="w-9 h-9 flex items-center justify-center rounded-full border border-[#e7e5e4] hover:bg-[#fafaf9]"
          >
            <ArrowLeft size={14} />
          </Link>
          <div className="w-10 h-10 rounded-full bg-[#ff5a36]/10 text-[#ff5a36] flex items-center justify-center shrink-0">
            <UserRound size={17} />
          </div>
          <div className="min-w-0">
            <div className="font-display text-xl leading-tight truncate flex items-center gap-2">
              <span className="truncate">{student.first_name} {student.last_name}</span>
              {student.archived && (
                <span
                  data-testid="student-passed-badge"
                  title={student.passed_date ? `Bestanden am ${student.passed_date.split("-").reverse().join(".")}` : "Bestanden"}
                  className="inline-flex items-center gap-1 text-[10px] font-semibold tracking-widest uppercase bg-[#166534] text-white px-2 py-0.5 rounded-full whitespace-nowrap"
                >
                  <CheckCircle2 size={10} strokeWidth={2.4} />
                  Bestanden{student.passed_date ? ` · ${student.passed_date.split("-").reverse().join(".")}` : ""}
                </span>
              )}
              {(() => {
                const age = ageFromBirthdate(student.birthdate);
                if (age == null) return null;
                if (age < 18) {
                  return (
                    <span
                      data-testid="student-minor-badge"
                      title={`${age} Jahre alt – Erziehungsberechtigte:r einwilligungspflichtig`}
                      className="inline-flex items-center gap-1 text-[10px] font-semibold tracking-widest uppercase bg-[#fef2f2] text-[#991b1b] border border-[#fecaca] px-2 py-0.5 rounded-full whitespace-nowrap"
                    >
                      <ShieldAlert size={10} strokeWidth={2.4} /> Unter 18 · {age}J
                    </span>
                  );
                }
                return null;
              })()}
              {(() => {
                const bal = Number(student.lesson_credit_balance || 0);
                if (bal <= 0) return null;
                const tone =
                  bal >= 3
                    ? "bg-[#dcfce7] text-[#166534] border-[#bbf7d0]"
                    : bal >= 1
                    ? "bg-[#fef3c7] text-[#92400e] border-[#fde68a]"
                    : "bg-[#fef2f2] text-[#991b1b] border-[#fecaca]";
                return (
                  <span
                    data-testid="student-abo-badge"
                    title={`Aboguthaben: ${bal} ${bal === 1 ? "Lektion" : "Lektionen"}`}
                    className={`inline-flex items-center gap-1 text-[10px] font-semibold tracking-widest uppercase ${tone} border px-2 py-0.5 rounded-full whitespace-nowrap`}
                  >
                    <Ticket size={10} strokeWidth={2.4} /> Abo · {bal} {bal === 1 ? "Lektion" : "Lektionen"}
                  </span>
                );
              })()}
            </div>
            <div className="text-xs text-[#78716c] truncate">
              {[
                student.category && `Kat. ${student.category}`,
                student.city,
                student.company,
                student.instructor,
              ]
                .filter(Boolean)
                .join(" · ")}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {saving && (
            <span className="text-[10px] tracking-widest uppercase text-[#78716c] mr-2 hidden sm:inline">
              <Save size={11} className="inline mr-1" /> Speichere …
            </span>
          )}
          <button
            type="button"
            onClick={toggleArchive}
            data-testid="admin-student-archive-toggle"
            title={student.archived
              ? "Reaktivieren – Schüler zurück in den regulären Region-Tab verschieben"
              : `Als bestanden archivieren – ins „Fertige Schüler"-Archiv verschieben`}
            className={`inline-flex items-center gap-1.5 text-xs font-semibold tracking-widest uppercase px-3.5 py-2 rounded-full transition-colors ${
              student.archived
                ? "bg-white border border-[#166534] text-[#166534] hover:bg-[#f0fdf4]"
                : "bg-[#166534] text-white hover:bg-[#14532d]"
            }`}
          >
            {student.archived ? (
              <><RotateCcw size={12} /> Reaktivieren</>
            ) : (
              <><CheckCircle2 size={12} /> Archivieren</>
            )}
          </button>
          <Link
            to="/admin?tab=students"
            className="text-xs font-semibold tracking-widest uppercase text-[#475569] px-3 py-2 hover:text-[#0f172a]"
          >
            Alle Schüler
          </Link>
        </div>
      </header>

      {/* Sub-tab nav */}
      <nav
        className="border-b border-[#e7e5e4] bg-white px-4 md:px-8 flex overflow-x-auto"
        data-testid="admin-student-tabs"
      >
        {SUB_TABS.map((tb) => {
          const Icon = tb.icon;
          const active = tab === tb.id;
          return (
            <button
              key={tb.id}
              onClick={() => changeTab(tb.id)}
              data-testid={`admin-student-tab-${tb.id}`}
              className={`flex items-center gap-2 px-3.5 py-3 text-xs font-semibold tracking-widest uppercase whitespace-nowrap border-b-2 transition-colors ${
                active
                  ? "border-[#ff5a36] text-[#0f172a]"
                  : "border-transparent text-[#78716c] hover:text-[#0f172a]"
              }`}
            >
              <Icon size={13} strokeWidth={2} />
              {tb.label}
            </button>
          );
        })}
      </nav>

      <main className="p-4 md:p-8 max-w-7xl mx-auto">
        {tab === "overview" && <OverviewTab student={student} onSave={saveField} onRefresh={load} />}
        {tab === "lessons" && <LessonsTab student={student} />}
        {tab === "invoices" && <InvoicesTab student={student} onStudentChanged={load} />}
        {tab === "activities" && <ActivitiesTab student={student} />}
        {tab === "documents" && <DocumentsTab student={student} />}
        {tab === "fahrkontrolle" && <FahrkontrolleTab student={student} />}
      </main>
    </div>
  );
}

function OverviewTab({ student, onSave, onRefresh }) {
  const [summary, setSummary] = useState(null);
  useEffect(() => {
    (async () => {
      try {
        const r = await api.get(`/students/${student.id}/summary`);
        setSummary(r.data);
      } catch {
        /* summary is optional – tolerate failures */
      }
    })();
  }, [student.id]);

  return (
    <div className="max-w-4xl">
      <h2 className="font-display text-3xl md:text-4xl leading-none tracking-tight mb-6">
        Übersicht
      </h2>

      {/* Dashboard tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6" data-testid="student-summary-tiles">
        <SummaryTile
          label="Offene Rechnungen"
          value={summary ? summary.open_invoices_count : "—"}
          sub={summary && summary.open_invoices_sum_chf > 0
            ? `CHF ${summary.open_invoices_sum_chf.toFixed(2)}`
            : (summary ? "Alles bezahlt" : "")}
          testid="summary-open-invoices"
          accent={summary && summary.open_invoices_count > 0 ? "warning" : "muted"}
        />
        <SummaryTile
          label="Kommende Termine"
          value={summary ? summary.upcoming_appointments_count : "—"}
          sub={summary && summary.next_appointment
            ? new Date(summary.next_appointment.start_datetime).toLocaleString("de-CH", {
                day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit"
              })
            : (summary ? "Nichts geplant" : "")}
          testid="summary-upcoming"
          accent="primary"
        />
        <SummaryTile
          label="Erledigte Termine"
          value={summary ? summary.completed_appointments_count : "—"}
          sub={summary
            ? (summary.completed_appointments_count > 0 ? "Bereits durchgeführt" : "Noch keine")
            : ""}
          testid="summary-completed"
          accent="muted"
        />
        <SummaryTile
          label="Geloggte Lektionen"
          value={summary ? summary.logged_lessons_count : "—"}
          sub="Fahrkontrolle-Journal"
          testid="summary-lessons"
          accent="muted"
        />
      </div>

      <AboCreditPanel student={student} onSave={onSave} />

      <div className="bg-white border border-[#e7e5e4] rounded-2xl p-5 md:p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
        <EditField label="Vorname"           value={student.first_name}    onSave={(v) => onSave("first_name", v)} />
        <EditField label="Nachname"          value={student.last_name}     onSave={(v) => onSave("last_name", v)} />
        <EditField label="Strasse"           value={student.street}        onSave={(v) => onSave("street", v)} />
        <div className="grid grid-cols-3 gap-3">
          <div className="col-span-1">
            <EditField label="PLZ"           value={student.zip}           onSave={(v) => onSave("zip", v)} />
          </div>
          <div className="col-span-2">
            <EditField label="Ort"           value={student.city}          onSave={(v) => onSave("city", v)} />
          </div>
        </div>
        <EditField label="Telefon"           value={student.phone}         onSave={(v) => onSave("phone", v)} />
        <EditField label="E-Mail"            value={student.email}         onSave={(v) => onSave("email", v)} />
        <EditField label="Firma"             value={student.company}       onSave={(v) => onSave("company", v)} />
        <EditField label="Kategorie"         value={student.category}      onSave={(v) => onSave("category", v)} />
        <EditField label="Fahrlehrer"        value={student.instructor}    onSave={(v) => onSave("instructor", v)} />
        <div>
          <label className="text-[10px] font-semibold tracking-widest uppercase text-[#475569] block mb-1">
            Region (Tab-Zuordnung)
          </label>
          <select
            value={student.region || ""}
            onChange={(e) => onSave("region", e.target.value)}
            data-testid="overview-field-region"
            className="w-full text-sm bg-[#fbf9f6] border border-[#e2e8f0] rounded-xl px-3 py-2 focus:outline-none focus:border-[#ff5a36]"
          >
            <option value="">— nicht zugewiesen (Übrige)</option>
            <option value="zh">Zürich (ZH)</option>
            <option value="sg">St. Gallen (SG)</option>
            <option value="sz">Schwyz (SZ)</option>
            <option value="gr">Graubünden (GR)</option>
            <option value="other">Übrige</option>
          </select>
        </div>
        <EditField label="Beginn Ausbildung" value={student.start_date}    type="date" onSave={(v) => onSave("start_date", v)} />
        <EditField label="Geburtsdatum"      value={student.birthdate}     type="date" onSave={(v) => onSave("birthdate", v)} />
        <EditField label="Datum Vorprüfung"  value={student.prep_exam_date} type="date" onSave={(v) => onSave("prep_exam_date", v)} />
        <EditField label="Datum Prüfung"     value={student.exam_date}     type="date" onSave={(v) => onSave("exam_date", v)} />
        <div className="md:col-span-2 mt-2 pt-3 border-t border-[#f3f0eb]">
          <div className="text-[10px] font-semibold tracking-widest uppercase text-[#78716c]">
            Erziehungsberechtigte:r (freiwillig · empfohlen bei Schüler:innen unter 18)
          </div>
        </div>
        <EditField label="Name Erziehungsberechtigte:r"    value={student.guardian_name}    onSave={(v) => onSave("guardian_name", v)} />
        <EditField label="E-Mail Erziehungsberechtigte:r"  value={student.guardian_email}   onSave={(v) => onSave("guardian_email", v)} />
      </div>

      <AgbSection student={student} onRefresh={onRefresh} />
      <StudentFormsSection student={student} />

      {/* Portal-Zugang — separater Block mit klar sichtbarem Abstand unter der AGB */}
      <div className="mt-8">
        <PortalAccessCard student={student} onRefresh={onRefresh} />
      </div>
    </div>
  );
}

/** Standalone card that lets the admin send/regenerate the student’s
 *  portal-setup link. Shows current activation status so the admin can
 *  see at a glance whether the student has already redeemed their link. */
function PortalAccessCard({ student, onRefresh }) {
  const activatedAt = student?.portal_activated_at;
  const invitedAt = student?.portal_invited_at;

  const status = activatedAt
    ? {
        testid: "portal-status-activated",
        tone: "bg-[#f0fdf4] border-[#bbf7d0] text-[#166534]",
        icon: <ShieldCheck size={12} strokeWidth={2.4} />,
        label: "Portal aktiviert",
        detail: `am ${formatDateDMY(activatedAt)}`,
      }
    : invitedAt
    ? {
        testid: "portal-status-invited",
        tone: "bg-[#fff7ed] border-[#fed7aa] text-[#c2410c]",
        icon: <Clock size={12} strokeWidth={2.4} />,
        label: "Eingeladen – wartet auf Aktivierung",
        detail: `am ${formatDateDMY(invitedAt)} verschickt`,
      }
    : {
        testid: "portal-status-not-invited",
        tone: "bg-[#fafaf9] border-[#e7e5e4] text-[#78716c]",
        icon: <AlertCircle size={12} strokeWidth={2.4} />,
        label: "Noch nicht eingeladen",
        detail: student?.email
          ? "Klick auf «Portal-Zugang», um einen Setup-Link zu senden"
          : "Zuerst E-Mail hinterlegen",
      };

  return (
    <div
      data-testid="student-portal-access-card"
      className="bg-white border border-[#e7e5e4] rounded-2xl p-5 md:p-6"
    >
      <div className="flex items-start gap-4 flex-wrap">
        <div className="flex-1 min-w-[220px]">
          <div className="flex items-center gap-2 mb-1">
            <Send size={16} className="text-[#ff5a36]" />
            <h3 className="font-display text-lg">Portal-Zugang</h3>
          </div>
          <p className="text-xs text-[#78716c] leading-relaxed mb-3">
            Schickt der Schüler:in einen einmaligen Setup-Link per E-Mail.
            Damit kann sie sich im Schüler-Portal ein Passwort setzen und
            danach jederzeit ihre Fahrstunden, Rechnungen und Termine
            einsehen.
          </p>
          <div
            data-testid={status.testid}
            className={`inline-flex items-center gap-1.5 text-[10px] font-semibold tracking-widest uppercase border rounded-full px-2.5 py-1 ${status.tone}`}
          >
            {status.icon}
            <span>{status.label}</span>
            {status.detail && (
              <span className="opacity-70 normal-case tracking-normal font-normal ml-1">
                · {status.detail}
              </span>
            )}
          </div>
        </div>
        <InviteStudentButton student={student} onRefresh={onRefresh} />
      </div>
    </div>
  );
}

function AgbSection({ student, onRefresh }) {
  const [sending, setSending] = useState(null);
  const send = async (target) => {
    setSending(target);
    try {
      const r = await api.post(`/terms/send/${student.id}`, null, { params: { target } });
      if (r.data.sent) {
        toast.success(`AGB an ${r.data.email} versendet`);
      } else {
        toast.message("Link erstellt", { description: r.data.detail });
      }
      onRefresh?.();
    } catch (e) {
      toast.error(formatApiError(e));
    } finally {
      setSending(null);
    }
  };

  return (
    <div
      data-testid="student-agb-section"
      className="bg-white border border-[#e7e5e4] rounded-2xl p-5 md:p-6 space-y-3"
    >
      <div className="flex items-center gap-2 mb-1">
        <ShieldCheck size={16} className="text-[#ff5a36]" />
        <h3 className="font-display text-lg">AGB / Einwilligung</h3>
      </div>
      <AgbRow
        label="Schüler:in"
        email={student.email}
        sentAt={student.agb_student_sent_at || student.agb_sent_at}
        confirmedAt={student.agb_student_confirmed_at || student.agb_confirmed_at}
        onSend={() => send("student")}
        isSending={sending === "student"}
        testid="student-agb-send-student"
      />
      <AgbRow
        label="Erziehungsberechtigte:r"
        email={student.guardian_email}
        sentAt={student.agb_guardian_sent_at}
        confirmedAt={student.agb_guardian_confirmed_at}
        onSend={() => send("guardian")}
        isSending={sending === "guardian"}
        testid="student-agb-send-guardian"
      />
    </div>
  );
}


function AgbRow({ label, email, sentAt, confirmedAt, onSend, isSending, testid }) {
  const disabled = !email || isSending;
  return (
    <div className="flex items-center gap-3 bg-[#fafaf9] border border-[#f3f0eb] rounded-xl px-4 py-3">
      <div className="flex-1 min-w-0">
        <div className="text-[10px] font-semibold tracking-widest uppercase text-[#78716c]">
          {label}
        </div>
        <div className="text-sm text-[#334155] truncate">
          {email || <span className="text-[#a8a29e] italic text-xs">keine E-Mail hinterlegt</span>}
        </div>
      </div>
      <AgbStatePill sentAt={sentAt} confirmedAt={confirmedAt} />
      <button
        type="button"
        onClick={onSend}
        disabled={disabled}
        data-testid={testid}
        className="inline-flex items-center gap-1.5 text-[10px] font-semibold tracking-widest uppercase bg-[#0f172a] text-white px-3.5 py-2 rounded-full hover:opacity-90 disabled:bg-[#e7e5e4] disabled:text-[#a8a29e] disabled:cursor-not-allowed"
      >
        {isSending ? <Loader2 size={11} className="animate-spin" /> : <Send size={11} />}
        Senden
      </button>
    </div>
  );
}


function AgbStatePill({ sentAt, confirmedAt }) {
  if (confirmedAt) {
    return (
      <span
        title={`Bestätigt am ${new Date(confirmedAt).toLocaleString("de-CH")}`}
        className="inline-flex items-center gap-1 text-[10px] font-semibold tracking-widest uppercase bg-[#f0fdf4] text-[#166534] px-2.5 py-1 rounded-full whitespace-nowrap"
      >
        <ShieldCheck size={11} /> Bestätigt
      </span>
    );
  }
  if (sentAt) {
    return (
      <span
        title={`Gesendet am ${new Date(sentAt).toLocaleString("de-CH")}`}
        className="inline-flex items-center gap-1 text-[10px] font-semibold tracking-widest uppercase bg-[#fff7ed] text-[#c2410c] px-2.5 py-1 rounded-full whitespace-nowrap"
      >
        <Clock size={11} /> Gesendet
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-[10px] font-semibold tracking-widest uppercase bg-[#fef2f2] text-[#991b1b] px-2.5 py-1 rounded-full whitespace-nowrap">
      <AlertCircle size={11} /> Offen
    </span>
  );
}


function SummaryTile({ label, value, sub, testid, accent = "muted" }) {
  const palette = {
    primary: "bg-[#ff5a36]/10 text-[#ff5a36] border-[#ff5a36]/20",
    warning: "bg-[#fef3c7] text-[#92400e] border-[#fde68a]",
    muted:   "bg-white text-[#0f172a] border-[#e7e5e4]",
  }[accent];
  return (
    <div
      data-testid={testid}
      className={`rounded-2xl border p-4 ${palette}`}
    >
      <div className="text-[10px] font-semibold tracking-widest uppercase opacity-80">
        {label}
      </div>
      <div className="font-display text-3xl leading-none mt-1">
        {value}
      </div>
      {sub && (
        <div className="text-xs opacity-70 mt-1 truncate" title={sub}>
          {sub}
        </div>
      )}
    </div>
  );
}

function EditField({ label, value, onSave, type = "text" }) {
  const [draft, setDraft] = useState(value || "");
  useEffect(() => {
    setDraft(value || "");
  }, [value]);
  return (
    <div>
      <label className="text-[10px] font-semibold tracking-widest uppercase text-[#475569] block mb-1">
        {label}
      </label>
      <input
        type={type}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => onSave(draft)}
        data-testid={`overview-field-${label.toLowerCase().replace(/[^a-z]+/g, "-")}`}
        className="w-full text-sm bg-[#fbf9f6] border border-[#e2e8f0] rounded-xl px-3 py-2 focus:outline-none focus:border-[#ff5a36]"
      />
    </div>
  );
}




/* ---------------------------------------------------------------------- */
/*  Invite student to the portal — one click generates a magic-link,      */
/*  triggers an SMTP invitation e-mail (if SMTP is configured) and lets   */
/*  the admin copy the link as fallback.                                  */
/* ---------------------------------------------------------------------- */
function InviteStudentButton({ student, onRefresh }) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [copied, setCopied] = useState(false);

  const invite = async () => {
    if (!student?.email) {
      toast.error("Schüler hat keine E-Mail-Adresse");
      return;
    }
    setBusy(true);
    try {
      const r = await api.post(`/portal/students/${student.id}/invite`);
      setResult(r.data);
      if (r.data.sent) {
        toast.success("Einladung per E-Mail versendet");
      } else {
        toast.message("Setup-Link erstellt", {
          description: r.data.detail || "SMTP nicht konfiguriert — Link unten kopieren.",
        });
      }
      // Refresh the parent so the invited/activated status pill updates
      onRefresh?.();
    } catch (e) {
      toast.error(formatApiError(e));
    } finally {
      setBusy(false);
    }
  };

  const copyLink = async () => {
    if (!result?.setup_url) return;
    try {
      await navigator.clipboard.writeText(result.setup_url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Zwischenablage nicht verfügbar");
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={invite}
        disabled={busy || !student?.email}
        data-testid="student-invite-portal"
        title={student?.email ? "Portal-Zugang einladen" : "Kein E-Mail hinterlegt"}
        className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-widest uppercase text-[#475569] px-3 py-2 rounded-lg hover:bg-[#fafaf9] hover:text-[#ff5a36] disabled:opacity-40 border border-[#e7e5e4]"
      >
        {busy ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
        Portal-Zugang
      </button>
      {result && (
        <div className="absolute right-0 mt-2 w-80 bg-white border border-[#e7e5e4] rounded-2xl p-4 shadow-lg z-50" data-testid="invite-result">
          <div className="text-xs font-semibold text-[#0f172a] mb-1.5">
            {result.sent ? "E-Mail wurde gesendet an" : "Setup-Link (bitte manuell teilen)"}
          </div>
          <div className="text-xs text-[#475569] mb-2 truncate">{result.email}</div>
          <div className="flex items-center gap-1.5 bg-[#fafaf9] rounded-lg p-2 text-[10px] font-mono break-all mb-2">
            {result.setup_url}
          </div>
          <button
            type="button"
            onClick={copyLink}
            data-testid="invite-copy-link"
            className="inline-flex items-center gap-1 text-[10px] font-semibold tracking-widest uppercase text-[#ff5a36] hover:underline"
          >
            {copied ? <Check size={11} /> : <Copy size={11} />}
            {copied ? "Kopiert" : "Link kopieren"}
          </button>
          <button
            type="button"
            onClick={() => setResult(null)}
            className="float-right text-[10px] tracking-widest uppercase text-[#78716c] hover:text-[#0f172a]"
          >
            Schliessen
          </button>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  AboCreditPanel — prominent Lesson-Abo balance editor on the Übersicht tab  */
/* -------------------------------------------------------------------------- */
function AboCreditPanel({ student, onSave }) {
  const current = Number(student.lesson_credit_balance || 0);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(current));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    // Keep local draft in sync when student doc refreshes.
    if (!editing) setDraft(String(current));
  }, [current, editing]);

  const commit = async () => {
    const n = Math.max(0, Math.min(999, parseInt(draft, 10) || 0));
    if (n === current) {
      setEditing(false);
      return;
    }
    setSaving(true);
    try {
      await onSave("lesson_credit_balance", n);
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  const adjust = async (delta) => {
    const n = Math.max(0, Math.min(999, current + delta));
    if (n === current) return;
    setSaving(true);
    try {
      await onSave("lesson_credit_balance", n);
    } finally {
      setSaving(false);
    }
  };

  const tone =
    current >= 3
      ? "from-[#dcfce7] to-[#bbf7d0] border-[#86efac] text-[#166534]"
      : current >= 1
      ? "from-[#fef3c7] to-[#fde68a] border-[#fcd34d] text-[#92400e]"
      : "from-[#f1f5f9] to-[#e2e8f0] border-[#cbd5e1] text-[#475569]";

  return (
    <div
      data-testid="abo-credit-panel"
      className={`bg-gradient-to-br ${tone} border-2 rounded-2xl p-5 md:p-6`}
    >
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-white/60 flex items-center justify-center shrink-0">
            <Ticket size={20} strokeWidth={2.2} />
          </div>
          <div>
            <div className="text-[10px] font-semibold tracking-widest uppercase opacity-70">
              Aboguthaben
            </div>
            {editing ? (
              <div className="flex items-center gap-2 mt-1">
                <input
                  type="number"
                  min="0"
                  max="999"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") commit();
                    if (e.key === "Escape") { setEditing(false); setDraft(String(current)); }
                  }}
                  autoFocus
                  data-testid="abo-credit-input"
                  className="font-display text-4xl leading-none tabular-nums bg-white/80 border border-white rounded-lg px-3 py-1 w-28 focus:outline-none"
                />
                <button
                  onClick={commit}
                  disabled={saving}
                  data-testid="abo-credit-save"
                  className="inline-flex items-center gap-1 text-[10px] font-semibold tracking-widest uppercase bg-[#0f172a] text-white px-3 py-1.5 rounded-full hover:opacity-90 disabled:opacity-50"
                >
                  {saving ? <Loader2 size={11} className="animate-spin" /> : <Check size={11} />}
                  Speichern
                </button>
                <button
                  onClick={() => { setEditing(false); setDraft(String(current)); }}
                  className="text-[10px] font-semibold tracking-widest uppercase text-current opacity-70 hover:opacity-100 px-2"
                >
                  Abbr.
                </button>
              </div>
            ) : (
              <div className="flex items-baseline gap-2 mt-0.5">
                <span className="font-display text-5xl leading-none tabular-nums" data-testid="abo-credit-value">
                  {current}
                </span>
                <span className="text-sm opacity-80">
                  {current === 1 ? "Lektion" : "Lektionen"}
                </span>
              </div>
            )}
            <div className="text-[11px] opacity-70 mt-1 max-w-md">
              {current === 0
                ? "Kein Abo aktiv — bei neuen Rechnungen wird kein Guthaben abgezogen."
                : "Bei jeder Lektions-Rechnung kannst du 0 – 3 Lektionen vom Abo abziehen."}
            </div>
          </div>
        </div>
        {!editing && (
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              onClick={() => adjust(-1)}
              disabled={saving || current <= 0}
              data-testid="abo-credit-minus"
              title="Eine Lektion abziehen (manuelle Korrektur)"
              className="w-9 h-9 rounded-full bg-white/70 border border-white flex items-center justify-center hover:bg-white disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <span className="text-xl leading-none">−</span>
            </button>
            <button
              onClick={() => adjust(+1)}
              disabled={saving}
              data-testid="abo-credit-plus"
              title="Eine Lektion gutschreiben (manuelle Korrektur)"
              className="w-9 h-9 rounded-full bg-white/70 border border-white flex items-center justify-center hover:bg-white disabled:opacity-30"
            >
              <span className="text-xl leading-none">+</span>
            </button>
            <button
              onClick={() => { setDraft(String(current)); setEditing(true); }}
              data-testid="abo-credit-edit"
              className="inline-flex items-center gap-1 text-[10px] font-semibold tracking-widest uppercase bg-white/80 border border-white px-3 py-2 rounded-full hover:bg-white"
            >
              Setzen …
            </button>
            {[5, 10, 20].map((n) => (
              <button
                key={n}
                onClick={() => adjust(n)}
                disabled={saving}
                data-testid={`abo-credit-add-${n}`}
                title={`${n} Lektionen gutschreiben`}
                className="text-[10px] font-semibold tracking-widest uppercase bg-white/60 border border-white px-2.5 py-1.5 rounded-full hover:bg-white disabled:opacity-30"
              >
                +{n}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

