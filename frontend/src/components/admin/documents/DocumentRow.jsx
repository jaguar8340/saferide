import { Car, FileText, Folder, Pencil, Trash2 } from "lucide-react";
import { FileLink } from "@/components/FileLink";
import { formatBytes, formatDate } from "./docUtils";

function Thumb({ doc }) {
  if (doc.kind === "image") {
    return (
      <img src={doc.url} alt="" loading="lazy"
        className="w-12 h-12 md:w-14 md:h-14 rounded-xl object-cover bg-[#f1f5f9] border border-[#e7e5e4] shrink-0" />
    );
  }
  return (
    <div className="w-12 h-12 md:w-14 md:h-14 rounded-xl bg-[#fef2f2] border border-[#fecaca] text-[#dc2626] flex flex-col items-center justify-center shrink-0">
      <FileText size={18} />
      <span className="text-[8px] font-bold tracking-widest mt-0.5">PDF</span>
    </div>
  );
}

const badgeCls = "inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full max-w-[160px]";

export function DocumentRow({ doc, onEdit, onDelete }) {
  return (
    <li
      data-testid={`documents-item-${doc.id}`}
      className="bg-white border border-[#e7e5e4] rounded-2xl hover:border-[#ff5a36]/60 hover:shadow-[0_6px_20px_-12px_rgba(15,23,42,0.35)] transition-[border-color,box-shadow] flex items-center gap-1 p-2 md:p-2.5"
    >
      <FileLink
        href={doc.url}
        label={doc.title}
        data-testid={`documents-download-${doc.id}`}
        title="Öffnen"
        className="flex items-center gap-3 flex-1 min-w-0 rounded-xl p-0.5 active:bg-[#fafaf9]"
      >
        <Thumb doc={doc} />
        <div className="min-w-0 flex-1">
          <div className="font-display text-[15px] leading-tight truncate text-[#0f172a]">{doc.title}</div>
          <div className="mt-1 flex items-center gap-1.5 flex-wrap">
            {doc.category && (
              <span className={`${badgeCls} bg-[#fff7ed] text-[#c2410c]`} data-testid={`documents-item-category-${doc.id}`}>
                <Folder size={9} className="shrink-0" /><span className="truncate">{doc.category}</span>
              </span>
            )}
            {doc.vehicle && (
              <span className={`${badgeCls} bg-[#eff6ff] text-[#1d4ed8]`} data-testid={`documents-item-vehicle-${doc.id}`}>
                <Car size={10} className="shrink-0" /><span className="truncate">{doc.vehicle}</span>
              </span>
            )}
            <span className="sm:hidden text-[10px] text-[#a8a29e] tabular-nums">{formatDate(doc.created_at)}</span>
          </div>
          {doc.note && <div className="text-xs text-[#64748b] mt-1 truncate">{doc.note}</div>}
        </div>
        <div className="hidden sm:block text-right text-[11px] text-[#a8a29e] shrink-0 tabular-nums leading-relaxed pr-1">
          <div>{formatDate(doc.created_at)}</div>
          <div>{formatBytes(doc.size)}</div>
        </div>
      </FileLink>
      <div className="flex flex-col sm:flex-row items-center shrink-0">
        <button type="button" onClick={() => onEdit(doc)} data-testid={`documents-edit-${doc.id}`} title="Bearbeiten"
          className="w-9 h-9 flex items-center justify-center rounded-full text-[#334155] hover:text-[#0f172a] hover:bg-[#f1f5f9] transition-colors">
          <Pencil size={14} />
        </button>
        <button type="button" onClick={() => onDelete(doc)} data-testid={`documents-delete-${doc.id}`} title="Löschen"
          className="w-9 h-9 flex items-center justify-center rounded-full text-[#dc2626] hover:bg-[#fef2f2] transition-colors">
          <Trash2 size={14} />
        </button>
      </div>
    </li>
  );
}
