"use client";

import ArrowTurnBackwardIcon from "@hugeicons/core-free-icons/ArrowTurnBackwardIcon";
import PencilEdit02Icon from "@hugeicons/core-free-icons/PencilEdit02Icon";
import RefreshIcon from "@hugeicons/core-free-icons/RefreshIcon";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  type ComponentPropsWithoutRef,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { cn } from "../lib/utils";
import { focus } from "../ui/control-styles";
import { Button } from "./button";

export type SignatureMode = "draw" | "type";

export interface SignatureValue {
  mode: SignatureMode;
  dataUrl: string | null;
  typedText?: string;
}

export interface SignaturePadProps extends Omit<ComponentPropsWithoutRef<"div">, "onChange"> {
  label?: string;
  defaultMode?: SignatureMode;
  height?: number;
  placeholder?: string;
  onChange?: (value: SignatureValue) => void;
}

type Stroke = Array<{ x: number; y: number }>;

const TYPE_STYLES = [
  { id: "script", label: "Script", font: 'Georgia, "Times New Roman", serif', italic: true },
  { id: "editorial", label: "Editorial", font: "Cambria, Georgia, serif", italic: false },
  { id: "mono", label: "Mono", font: '"IBM Plex Mono", ui-monospace, monospace', italic: false },
] as const;

export function SignaturePad({
  label = "Signature",
  defaultMode = "draw",
  height = 160,
  placeholder = "Type your full legal name",
  onChange,
  className,
  ...props
}: SignaturePadProps) {
  const [mode, setMode] = useState<SignatureMode>(defaultMode);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [typedText, setTypedText] = useState("");
  const [typeStyle, setTypeStyle] = useState<(typeof TYPE_STYLES)[number]["id"]>("script");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const activeStrokeRef = useRef<Stroke>([]);

  const redraw = useCallback(
    (nextStrokes: Stroke[]) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(1, Math.round(rect.width));
      const h = Math.max(1, Math.round(height));
      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const strokeColor =
        typeof window !== "undefined" ? getComputedStyle(canvas).color || "#18181b" : "#18181b";
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 2.2;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      for (const stroke of nextStrokes) {
        if (stroke.length === 0) continue;
        ctx.beginPath();
        ctx.moveTo(stroke[0].x, stroke[0].y);
        for (let i = 1; i < stroke.length; i++) {
          ctx.lineTo(stroke[i].x, stroke[i].y);
        }
        if (stroke.length === 1) {
          ctx.lineTo(stroke[0].x + 0.1, stroke[0].y + 0.1);
        }
        ctx.stroke();
      }
    },
    [height],
  );

  useEffect(() => {
    if (mode === "draw") {
      redraw(strokes);
    }
  }, [mode, strokes, redraw]);

  const emitDraw = (nextStrokes: Stroke[]) => {
    const canvas = canvasRef.current;
    const dataUrl = nextStrokes.length > 0 && canvas ? canvas.toDataURL("image/png") : null;
    onChange?.({ mode: "draw", dataUrl });
  };

  const pointerPoint = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    drawingRef.current = true;
    const pt = pointerPoint(event);
    activeStrokeRef.current = [pt];
    redraw([...strokes, activeStrokeRef.current]);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    activeStrokeRef.current.push(pointerPoint(event));
    redraw([...strokes, activeStrokeRef.current]);
  };

  const handlePointerUp = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const committed = [...strokes, [...activeStrokeRef.current]];
    activeStrokeRef.current = [];
    setStrokes(committed);
    redraw(committed);
    emitDraw(committed);
  };

  const handleUndo = () => {
    const next = strokes.slice(0, -1);
    setStrokes(next);
    redraw(next);
    emitDraw(next);
  };

  const handleClear = () => {
    if (mode === "draw") {
      setStrokes([]);
      redraw([]);
      onChange?.({ mode: "draw", dataUrl: null });
    } else {
      setTypedText("");
      onChange?.({ mode: "type", dataUrl: null, typedText: "" });
    }
  };

  const activeFont = TYPE_STYLES.find((s) => s.id === typeStyle) ?? TYPE_STYLES[0];

  return (
    <div
      data-slot="signature-pad"
      className={cn(
        "overflow-hidden rounded-panel border border-border bg-card text-card-foreground shadow-xs",
        className,
      )}
      {...props}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/40 px-3.5 py-2.5">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
          <HugeiconsIcon icon={PencilEdit02Icon} size={14} aria-hidden="true" />
          {label}
        </span>

        <div className="flex items-center gap-1.5">
          <div
            role="tablist"
            aria-label="Signature input mode"
            className="inline-flex rounded-control border border-border bg-background p-0.5"
          >
            {(
              [
                ["draw", "Draw"],
                ["type", "Type"],
              ] as const
            ).map(([key, text]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={mode === key}
                onClick={() => setMode(key)}
                className={cn(
                  "cursor-pointer rounded-[calc(var(--radius-control)-2px)] px-2.5 py-0.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground aria-selected:bg-muted aria-selected:text-foreground",
                  focus,
                )}
              >
                {text}
              </button>
            ))}
          </div>

          {mode === "draw" && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={strokes.length === 0}
              onClick={handleUndo}
              icon={<HugeiconsIcon icon={ArrowTurnBackwardIcon} />}
            >
              Undo
            </Button>
          )}

          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={mode === "draw" ? strokes.length === 0 : !typedText.trim()}
            onClick={handleClear}
            icon={<HugeiconsIcon icon={RefreshIcon} />}
          >
            Clear
          </Button>
        </div>
      </div>

      {mode === "draw" ? (
        <div className="relative bg-background">
          <canvas
            ref={canvasRef}
            aria-label="Draw signature canvas"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="block w-full cursor-crosshair touch-none text-foreground"
            style={{ height }}
          />
          {strokes.length === 0 && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs text-muted-foreground">
              Sign inside this box using mouse or touch
            </div>
          )}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-6 bottom-5 left-6 border-b border-dashed border-border"
          />
        </div>
      ) : (
        <div className="space-y-3 bg-background p-4">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={typedText}
              onChange={(event) => {
                const next = event.target.value;
                setTypedText(next);
                onChange?.({ mode: "type", dataUrl: null, typedText: next });
              }}
              placeholder={placeholder}
              aria-label="Typed signature"
              className={cn(
                "h-8 min-w-0 flex-1 rounded-control border border-border bg-card px-2.5 text-xs text-foreground outline-none placeholder:text-muted-foreground",
                focus,
              )}
            />
            <div className="inline-flex rounded-control border border-border bg-muted/50 p-0.5">
              {TYPE_STYLES.map((style) => (
                <button
                  key={style.id}
                  type="button"
                  aria-pressed={typeStyle === style.id}
                  onClick={() => setTypeStyle(style.id)}
                  className={cn(
                    "cursor-pointer rounded-[calc(var(--radius-control)-2px)] px-2 py-0.5 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground aria-pressed:bg-card aria-pressed:text-foreground",
                    focus,
                  )}
                >
                  {style.label}
                </button>
              ))}
            </div>
          </div>

          <div
            className="flex items-center justify-center rounded-control border border-dashed border-border bg-card px-4 text-center"
            style={{
              height: Math.max(88, height - 56),
              fontFamily: activeFont.font,
              fontStyle: activeFont.italic ? "italic" : "normal",
              fontSize: 28,
            }}
          >
            {typedText.trim() ? (
              <span className="truncate text-foreground">{typedText}</span>
            ) : (
              <span className="font-sans text-xs text-muted-foreground not-italic">
                Your signature preview appears here
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
