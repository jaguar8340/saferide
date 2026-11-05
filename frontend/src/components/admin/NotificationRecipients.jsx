import { useState } from "react";
import { BellRing, Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { api, formatApiError } from "@/lib/api";

/** Empfänger-Adressen für Benachrichtigungen bei neuen Buchungs-, Kontakt- und VKU-Eingängen. */
export function NotificationRecipients({ data, onSaved }) {
  const [value, setValue] = useState(data.notification_emails ?? "");
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const saved = (data.notification_emails || "").split(",").map((s) => s.trim()).filter(Boolean);

  const save = async () => {
    if (value.trim() === (data.notification_emails || "").trim()) return;
    setSaving(true);
    try {
      const r = await api.patch("/settings/business", { notification_emails: value });
      onSaved(r.data);
      setValue(r.data.notification_emails || "");
      toast.success("Empfänger gespeichert");
    } catch (e) {
      toast.error(formatApiError(e));
    } finally {
      setSaving(false);
    }
  };

  const sendTest = async () => {
    setTesting(true);
    try {
      const r = await api.post("/settings/business/notification/test");
      toast.success(`Test-Mail gesendet an ${r.data.recipients.join(", ")}`);
    } catch (e) {
      toast.error(formatApiError(e));
    } finally {
      setTesting(false);
    }
  };

  return (
    <div data-testid="notification-recipients-card" className="bg-white border-2 border-[#0f172a] rounded-2xl p-5 mb-4">
      <div className="flex items-center gap-2 mb-1">
        <BellRing size={14} className="text-[#ff5a36]" />
        <div className="text-[10px] font-semibold tracking-widest uppercase text-[#475569]">
          Benachrichtigung bei neuen Eingängen
        </div>
      </div>
      <p className="text-xs text-[#78716c] mb-4 leading-relaxed">
        Bei jeder neuen <strong>Buchungsanfrage</strong>, jeder Nachricht über das{" "}
        <strong>Kontaktformular</strong> und jeder <strong>VKU-Anmeldung</strong> geht sofort ein
        Mail an diese Adressen. „Antworten" im Mail geht direkt an die Kundin / den Kunden.
      </p>
      <label className="text-[11px] font-semibold text-[#475569] block mb-1">
        Empfänger-Adressen (mehrere mit Komma trennen)
        {saving && <Loader2 size={10} className="inline-block ml-2 animate-spin text-[#ff5a36]" />}
      </label>
      <input
        type="text"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        placeholder="info@saferide.ch, nadine@beispiel.ch"
        data-testid="bs-notification_emails"
        autoComplete="off"
        className="w-full text-sm bg-[#fbf9f6] border border-[#e2e8f0] rounded-lg px-3 py-2 focus:outline-none focus:border-[#ff5a36]"
      />
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {saved.length === 0 ? (
          <span data-testid="notification-recipients-empty" className="text-[11px] text-[#b45309]">
            Noch keine Adresse hinterlegt – es werden keine Benachrichtigungen verschickt.
          </span>
        ) : (
          saved.map((m) => (
            <span
              key={m}
              data-testid={`notification-recipient-${m}`}
              className="text-[11px] font-medium bg-[#f1f5f9] text-[#0f172a] px-2.5 py-1 rounded-full"
            >
              {m}
            </span>
          ))
        )}
        <button
          type="button"
          onClick={sendTest}
          disabled={testing || saved.length === 0}
          data-testid="bs-notification-test"
          className="ml-auto inline-flex items-center gap-1.5 text-[10px] font-semibold tracking-widest uppercase bg-[#ff5a36] text-white px-3.5 py-2 rounded-full hover:opacity-90 disabled:opacity-40 transition-opacity"
        >
          {testing ? <Loader2 size={11} className="animate-spin" /> : <Send size={11} />}
          Test-Mail senden
        </button>
      </div>
    </div>
  );
}
