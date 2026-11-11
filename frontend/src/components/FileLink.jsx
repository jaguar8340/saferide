import { useEffect, useState } from "react";
import { toast } from "sonner";
import { formatApiError } from "@/lib/api";
import { filePathOf, isFresh, isStandaloneApp, openExternal, presignFile } from "@/lib/fileOpen";

/** <a target="_blank"> for uploaded files that also works in the iPhone home-screen app. */
export function FileLink({ href, children, onClick, label, ...rest }) {
  const path = isStandaloneApp() ? filePathOf(href) : null;
  const [direct, setDirect] = useState(null);

  useEffect(() => {
    if (!path) return undefined;
    let alive = true;
    presignFile(path).then((u) => alive && setDirect(u)).catch(() => {});
    return () => { alive = false; };
  }, [path]);

  const handleClick = (e) => {
    onClick?.(e);
    if (!path || (direct && isFresh(path))) return;
    e.preventDefault();
    presignFile(path)
      .then((u) => { setDirect(u); openExternal(u, label); })
      .catch((err) => toast.error(formatApiError(err)));
  };

  return (
    <a href={direct || href} target="_blank" rel="noopener noreferrer" onClick={handleClick} {...rest}>
      {children}
    </a>
  );
}
