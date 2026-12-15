import { useEffect, useRef } from "react";
import { LinkIcon, UnlinkIcon } from "lucide-react";
import { OCT_SCAN_HEIGHT, OCT_SCAN_WIDTH, type OCTVolume } from "../api";
import { usePreload } from "../hooks/usePreload";
import { useBScanStore } from "../stores/syncStore";
import { Button } from "./ui/button";
import { Slider } from "./ui/slider";

type Props = {
  volume: OCTVolume;
  label: string;
};

const WHEEL_PX_PER_SCAN = 120;
const DRAG_PX_PER_SCAN = 3;

export function BScanViewer({ volume, label }: Props) {
  const scans = volume.image_data ?? [];
  const scanSize = scans.length;
  const { loaded, ready } = usePreload(scans);

  const storedIndex = useBScanStore((state) => state.indices[label]);
  const index = storedIndex ?? Math.floor(Math.max(0, scanSize - 1) / 2);
  const linked = useBScanStore((state) => state.linked);
  const setIndex = useBScanStore((state) => state.setIndex);
  const toggleLinked = useBScanStore((state) => state.toggleLinked);
  const initialize = useBScanStore((state) => state.initialize);

  const stageRef = useRef<HTMLDivElement>(null);
  const indexRef = useRef(index);
  const dragRef = useRef<{ y: number; index: number } | null>(null);

  indexRef.current = index;

  const go = (next: number) => setIndex(label, next);

  useEffect(() => {
    initialize(label, scanSize);
  }, [initialize, label, scanSize]);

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
      useBScanStore.getState().setIndex(label, indexRef.current + steps);
    };

    stage.addEventListener("wheel", handleWheel, { passive: false });
    return () => stage.removeEventListener("wheel", handleWheel);
  }, [label]);

  return (
    <section
      aria-label={`Volume ${label}`}
      className="flex min-h-0 flex-col overflow-hidden rounded-md border border-line bg-panel"
    >
      <header className="flex items-baseline justify-between px-4 py-2">
        <h2 className="font-medium">Volume {label}</h2>
        <output className="text-sm text-foreground/40">
          B-scan {index + 1} / {scanSize}
        </output>
      </header>

      <div
        ref={stageRef}
        tabIndex={0}
        role="img"
        aria-label={`Volume ${label}, B-scan ${index + 1} of ${scanSize}`}
        className="relative min-h-0 w-full flex-1 cursor-ns-resize touch-none select-none bg-black"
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
          src={scans[index]}
          alt=""
          draggable={false}
          className="h-full w-full object-contain"
        />

        {!ready && (
          <div className="absolute inset-x-0 bottom-0 bg-black/70 px-3 py-1.5 text-xs text-muted">
            Loading scans… {loaded} / {scanSize}
            <div className="mt-1 h-0.5 bg-line">
              <div
                className="h-full bg-signal"
                style={{ width: `${(loaded / scanSize) * 100}%` }}
              />
            </div>
          </div>
        )}
      </div>
      <div className="mx-4 my-3">
        <Slider
          min={0}
          max={scanSize - 1}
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
