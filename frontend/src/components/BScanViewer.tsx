import { useEffect, useRef } from "react";
import { bscanUrl  } from "../api";
import type {Volume} from "../api";
import { usePreload } from "../hooks/usePreload";

type Props = {
  volume: Volume;
  label: "A" | "B";
  index: number;
  onIndexChange: (i: number) => void;
};

const WHEEL_PX_PER_SCAN = 40;
const DRAG_PX_PER_SCAN = 3;

export function BScanViewer({ volume, label, index, onIndexChange }: Props) {
  const max = volume.size - 1;
  const { loaded, ready } = usePreload(volume.id, volume.size);

  const stage = useRef<HTMLDivElement>(null);
  const indexRef = useRef(index);
  indexRef.current = index;
  const go = (i: number) => onIndexChange(Math.min(max, Math.max(0, i)));

  // Wheel needs a non-passive listener to stop the page from scrolling.
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    let acc = 0;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      acc += e.deltaY;
      const steps = Math.trunc(acc / WHEEL_PX_PER_SCAN);
      if (steps) {
        acc -= steps * WHEEL_PX_PER_SCAN;
        onIndexChange(Math.min(max, Math.max(0, indexRef.current + steps)));
      }
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [max, onIndexChange]);

  // Vertical drag to scrub.
  const drag = useRef<{ y: number; start: number } | null>(null);

  return (
    <section
      aria-label={`Volume ${label}`}
      className="flex min-h-0 flex-col overflow-hidden rounded-md border border-line bg-panel"
    >
      <header className="flex items-baseline justify-between px-4 py-2">
        <h2 className="font-medium">Volume {label}</h2>
        <output className="text-sm text-muted">
          B-scan {index + 1} / {volume.size}
        </output>
      </header>

      <div
        ref={stage}
        tabIndex={0}
        role="img"
        aria-label={`Volume ${label}, B-scan ${index + 1} of ${volume.size}. Use arrow keys to scrub.`}
        style={{ aspectRatio: `${volume.width} / ${volume.height}` }}
        className="relative w-full cursor-ns-resize touch-none select-none bg-black"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { y: e.clientY, start: index };
        }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          go(
            drag.current.start +
              Math.round((e.clientY - drag.current.y) / DRAG_PX_PER_SCAN),
          );
        }}
        onPointerUp={() => (drag.current = null)}
        onKeyDown={(e) => {
          const step = e.shiftKey ? 10 : 1;
          const keys: Record<string, number> = {
            ArrowDown: step,
            ArrowRight: step,
            PageDown: 10,
            ArrowUp: -step,
            ArrowLeft: -step,
            PageUp: -10,
          };
          if (e.key === "Home") go(0);
          else if (e.key === "End") go(max);
          else if (e.key in keys) go(index + keys[e.key]);
          else return;
          e.preventDefault();
        }}
      >
        <img
          src={bscanUrl(volume.id, index)}
          alt=""
          draggable={false}
          className="h-full w-full object-contain"
        />
        {!ready && (
          <div className="absolute inset-x-0 bottom-0 bg-black/70 px-3 py-1.5 text-xs text-muted">
            Loading scans… {loaded} / {volume.size}
            <div className="mt-1 h-0.5 bg-line">
              <div
                className="h-full bg-signal"
                style={{ width: `${(loaded / volume.size) * 100}%` }}
              />
            </div>
          </div>
        )}
      </div>

      <input
        type="range"
        min={0}
        max={max}
        value={index}
        onChange={(e) => go(Number(e.target.value))}
        aria-label={`Volume ${label} B-scan position`}
        className="mx-4 my-3 accent-signal"
      />
    </section>
  );
}
