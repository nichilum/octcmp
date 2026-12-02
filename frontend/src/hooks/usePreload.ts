import { useEffect, useState } from "react";
import { bscanUrl } from "../api";

/** Preloads a volume's B-scans, middle first (where scrubbing starts), so scrubbing never waits. */
export function usePreload(volumeId: string, count: number) {
  const [loaded, setLoaded] = useState(0);

  useEffect(() => {
    let alive = true;
    setLoaded(0);
    const mid = Math.floor(count / 2);
    const order = Array.from({ length: count }, (_, i) => i).sort(
      (a, b) => Math.abs(a - mid) - Math.abs(b - mid),
    );
    const imgs = order.map((n) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = img.onerror = () => alive && setLoaded((c) => c + 1);
      img.src = bscanUrl(volumeId, n);
      return img;
    });
    return () => {
      alive = false;
      imgs.forEach((i) => (i.onload = i.onerror = null));
    };
  }, [volumeId, count]);

  return { loaded, ready: loaded >= count };
}
