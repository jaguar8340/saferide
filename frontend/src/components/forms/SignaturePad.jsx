import { useCallback, useEffect, useRef, useState } from "react";
import { Eraser, PenLine } from "lucide-react";

const EXPORT_W = 900;
const EXPORT_H = 300;

function drawStrokes(ctx, strokes, w, h, lineWidth) {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = lineWidth;
  strokes.forEach((s) => {
    ctx.beginPath();
    s.forEach(([x, y], i) => (i ? ctx.lineTo(x * w, y * h) : ctx.moveTo(x * w, y * h)));
    if (s.length === 1) ctx.lineTo(s[0][0] * w + 0.5, s[0][1] * h + 0.5);
    ctx.stroke();
  });
}

/** Finger/mouse signature (iPhone, iPad, desktop). Strokes are kept normalised so rotating the device keeps the signature. */
export function SignaturePad({ onChange, invalid, testid, disabled }) {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const strokes = useRef([]);
  const drawing = useRef(false);
  const [hasInk, setHasInk] = useState(false);

  const redraw = useCallback(() => {
    const c = canvasRef.current;
    const wrap = wrapRef.current;
    if (!c || !wrap) return;
    const dpr = window.devicePixelRatio || 1;
    const w = wrap.clientWidth;
    const h = wrap.clientHeight;
    c.width = Math.round(w * dpr);
    c.height = Math.round(h * dpr);
    c.style.width = `${w}px`;
    c.style.height = `${h}px`;
    const ctx = c.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawStrokes(ctx, strokes.current, w, h, 2.4);
  }, []);

  useEffect(() => {
    redraw();
    const ro = new ResizeObserver(redraw);
    ro.observe(wrapRef.current);
    return () => ro.disconnect();
  }, [redraw]);

  const exportPng = () => {
    const c = document.createElement("canvas");
    c.width = EXPORT_W;
    c.height = EXPORT_H;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, EXPORT_W, EXPORT_H);
    drawStrokes(ctx, strokes.current, EXPORT_W, EXPORT_H, 4.5);
    onChange(c.toDataURL("image/png"));
  };

  const point = (e) => {
    const r = canvasRef.current.getBoundingClientRect();
    return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))];
  };
  const down = (e) => {
    if (disabled) return;
    e.preventDefault();
    canvasRef.current.setPointerCapture?.(e.pointerId);
    drawing.current = true;
    strokes.current.push([point(e)]);
    redraw();
  };
  const move = (e) => {
    if (!drawing.current) return;
    e.preventDefault();
    strokes.current[strokes.current.length - 1].push(point(e));
    redraw();
  };
  const up = () => {
    if (!drawing.current) return;
    drawing.current = false;
    setHasInk(true);
    exportPng();
  };
  const clear = () => {
    strokes.current = [];
    setHasInk(false);
    redraw();
    onChange("");
  };

  return (
    <div>
      <div
        ref={wrapRef}
        className={`relative h-40 sm:h-48 rounded-2xl border-2 border-dashed bg-white overflow-hidden select-none ${
          invalid ? "border-[#dc2626]" : hasInk ? "border-[#0f172a]/40" : "border-[#d6d3d1]"
        }`}
        style={{ WebkitUserSelect: "none", WebkitTouchCallout: "none" }}
      >
        <canvas
          ref={canvasRef}
          data-testid={testid}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onPointerLeave={up}
          className="absolute inset-0 touch-none cursor-crosshair"
          style={{ touchAction: "none" }}
        />
        <div className="pointer-events-none absolute left-6 right-6 bottom-10 border-b border-[#cbd5e1]" />
        <span className="pointer-events-none absolute left-6 bottom-11 text-lg text-[#94a3b8]">×</span>
        {!hasInk && (
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center gap-2 text-sm text-[#a8a29e]">
            <PenLine size={15} /> Hier mit dem Finger unterschreiben
          </span>
        )}
      </div>
      <div className="mt-2 flex justify-end">
        <button type="button" onClick={clear} disabled={!hasInk || disabled} data-testid={`${testid}-clear`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#57534e] px-3 py-2 rounded-full hover:bg-[#f5f5f4] disabled:opacity-40">
          <Eraser size={13} /> Löschen
        </button>
      </div>
    </div>
  );
}
