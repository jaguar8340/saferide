import { toast } from "sonner";
import { api, formatApiError } from "@/lib/api";

// iPhone home-screen app: same-origin links open in the app window with no way back.
// Direct S3 links (other origin) open in a separate Safari window instead.
export const isStandaloneApp = () =>
  typeof window !== "undefined" &&
  (window.navigator.standalone === true ||
    !!window.matchMedia?.("(display-mode: standalone)").matches);

export const filePathOf = (href) => {
  if (!href || typeof href !== "string") return null;
  const i = href.indexOf("/api/files/");
  return i >= 0 ? href.slice(i + "/api/files/".length).split("?")[0] : null;
};

const TTL_MS = 11 * 3600 * 1000;
const cache = new Map();
let queue = new Map();
let timer = null;

export const isFresh = (path) => {
  const hit = cache.get(path);
  return !!hit && Date.now() - hit.at < TTL_MS;
};

async function flush() {
  const batch = queue;
  queue = new Map();
  const paths = [...batch.keys()];
  try {
    const r = await api.post("/file-links/presign", { paths });
    paths.forEach((p) => {
      const url = r.data?.links?.[p];
      if (url) cache.set(p, { url, at: Date.now() });
      batch.get(p).forEach((h) => (url ? h.resolve(url) : h.reject(new Error("Datei nicht gefunden"))));
    });
  } catch (e) {
    paths.forEach((p) => batch.get(p).forEach((h) => h.reject(e)));
  }
}

export function presignFile(path) {
  if (isFresh(path)) return Promise.resolve(cache.get(path).url);
  return new Promise((resolve, reject) => {
    if (!queue.has(path)) queue.set(path, []);
    queue.get(path).push({ resolve, reject });
    clearTimeout(timer);
    timer = setTimeout(flush, 40);
  });
}

export function openExternal(url, label = "Datei") {
  if (window.open(url, "_blank")) return;
  toast(`${label} ist bereit`, {
    duration: 20000,
    action: { label: "Öffnen", onClick: () => window.open(url, "_blank") },
  });
}

/** Deliver a generated file (Blob). Desktop: download or new tab. Home-screen app: Safari window. */
export async function deliverBlob(blob, filename, { open = false } = {}) {
  if (isStandaloneApp()) {
    try {
      const fd = new FormData();
      fd.append("file", blob, filename);
      const r = await api.post("/file-links/temp", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      openExternal(r.data.url, filename);
    } catch (e) {
      toast.error(formatApiError(e));
    }
    return;
  }
  const url = URL.createObjectURL(blob);
  if (!(open && window.open(url, "_blank"))) {
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
