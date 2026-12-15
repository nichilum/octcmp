import { useEffect, useRef } from "react";
import { LinkIcon, UnlinkIcon } from "lucide-react";
import type { Volume } from "../api";
import { usePreload } from "../hooks/usePreload";
import { useBScanStore } from "../stores/syncStore";
import { Button } from "./ui/button";
import { Slider } from "./ui/slider";

type Label = "A" | "B";

type Props = {
  volume: Volume;
  label: Label;
};

const WHEEL_PX_PER_SCAN = 120;
const DRAG_PX_PER_SCAN = 3;

export function BScanViewer({ volume, label }: Props) {
  const max = volume.size - 1;
  const { loaded, ready } = usePreload(volume.scans);

  const index = useBScanStore((state) => state.indices[label]);
  const linked = useBScanStore((state) => state.linked);
  const setIndex = useBScanStore((state) => state.setIndex);
  const toggleLinked = useBScanStore((state) => state.toggleLinked);
  const initialize = useBScanStore((state) => state.initialize);

  const stageRef = useRef<HTMLDivElement>(null);
  const indexRef = useRef(index);
  const dragRef = useRef<{ y: number; index: number } | null>(null);

  indexRef.current = index;

  const go = (next: number) => setIndex(label, next, max);

  useEffect(() => {
    initialize(label, volume.size);
  }, [initialize, label, volume.size]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    let wheelPixels = 0;

    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();

      wheelPixels += event.deltaY;
      const steps = Math.trunc(wheelPixels / WHEEL_PX_PER_SCAN);

      if (!steps) return;

      wheelPixels -= steps * WHEEL_PX_PER_SCAN;
      useBScanStore.getState().setIndex(label, indexRef.current + steps, max);
    };

    stage.addEventListener("wheel", handleWheel, { passive: false });
    return () => stage.removeEventListener("wheel", handleWheel);
  }, [label, max]);

  return (
    <section
      aria-label={`Volume ${label}`}
      className="flex min-h-0 flex-col overflow-hidden rounded-md border border-line bg-panel"
    >
      <header className="flex items-baseline justify-between px-4 py-2">
        <h2 className="font-medium">Volume {label}</h2>
        <output className="text-sm text-foreground/40">
          B-scan {index + 1} / {volume.size}
        </output>
      </header>

      <div
        ref={stageRef}
        tabIndex={0}
        role="img"
        aria-label={`Volume ${label}, B-scan ${index + 1} of ${volume.size}`}
        style={{ aspectRatio: `${volume.width} / ${volume.height}` }}
        className="relative w-full cursor-ns-resize touch-none select-none bg-black"
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          dragRef.current = { y: event.clientY, index };
        }}
        onPointerMove={(event) => {
          if (!dragRef.current) return;

          go(
            dragRef.current.index +
              Math.round(
                (event.clientY - dragRef.current.y) / DRAG_PX_PER_SCAN,
              ),
          );
        }}
        onPointerUp={() => {
          dragRef.current = null;
        }}
        onKeyDown={(event) => {
          const step = event.shiftKey ? 10 : 1;
          const changes: Record<string, number> = {
            ArrowDown: step,
            ArrowRight: step,
            ArrowUp: -step,
            ArrowLeft: -step,
            PageDown: 10,
            PageUp: -10,
          };

          if (!(event.key in changes)) return;

          event.preventDefault();
          go(index + changes[event.key]);
        }}
      >
        <img
          src={volume.scans[index]}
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
      <div className="mx-4 my-3">
        <Slider
          min={0}
          max={max}
          value={index}
          onValueChange={(value) => go(Number(value))}
          aria-label={`Volume ${label} B-scan position`}
        />
      </div>

      <Button
        variant="ghost"
        size="icon"
        className="self-center"
        onClick={toggleLinked}
        aria-label={linked ? "Unlink B-scan viewers" : "Link B-scan viewers"}
        aria-pressed={linked}
      >
        {linked ? <LinkIcon /> : <UnlinkIcon />}
      </Button>
    </section>
  );
}
