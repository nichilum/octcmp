import { queryOptions  } from "@tanstack/react-query";
import type {QueryClient} from "@tanstack/react-query";

const ROUNDS = 10;

export type Volume = {
  id: string;
  size: number;
  width: number;
  height: number;
};

export type Case = {
  fundusId: string;
  correctId: string;
  volumes: [Volume, Volume]; // already shuffled: position carries no information
};

export type Result = {
  fundusId: string;
  chosenId: string;
  correctId: string;
  correct: boolean;
  timeMs: number;
  coverage: Record<string, number>; // volume id -> fraction of B-scans viewed
};

export const fundusUrl = (id: string) => `/data/fundus/${id}`;
export const bscanUrl = (volumeId: string, n: number) =>
  `/data/oct/${volumeId}/${n}`;

// Accepts JSON-encoded ("abc") or plain-text ids.
async function get<T>(path: string): Promise<T> {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  const text = await res.text();
  try {
    return JSON.parse(text) as T;
  } catch {
    return text.trim() as T;
  }
}

function shuffle<T>(a: T[]): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

/** Which fundus images this run will use, in order. */
export const planQuery = queryOptions({
  queryKey: ["plan"],
  queryFn: async () => [
    ...new Set(await get<string[]>(`/data/fundus/random?amount=${ROUNDS}`)),
  ],
  staleTime: Infinity,
  gcTime: Infinity,
});

async function loadVolume(id: string): Promise<Volume> {
  const i = await get<{
    vol_size: number;
    b_scan_width: number;
    b_scan_height: number;
  }>(`/data/oct/${id}/info`);
  return {
    id,
    size: i.vol_size,
    width: i.b_scan_width,
    height: i.b_scan_height,
  };
}

async function pickDistractor(
  fundusId: string,
  correctId: string,
): Promise<string> {
  for (let tries = 0; tries < 10; tries++) {
    const id = await get<string>("/data/oct/random");
    if (id === correctId) continue;
    if ((await get<string>(`/data/oct/${id}/fundus`)) === fundusId) continue;
    return id;
  }
  throw new Error("Could not find a distractor volume");
}

export const caseQuery = (fundusId: string) =>
  queryOptions({
    queryKey: ["case", fundusId],
    queryFn: async (): Promise<Case> => {
      const correctId = await get<string>(`/data/fundus/${fundusId}/oct`);
      const otherId = await pickDistractor(fundusId, correctId);
      const vols = await Promise.all([
        loadVolume(correctId),
        loadVolume(otherId),
      ]);
      return {
        fundusId,
        correctId,
        volumes: shuffle(vols) as [Volume, Volume],
      };
    },
    staleTime: Infinity,
    gcTime: Infinity,
  });

/** Results live in the query cache until a backend endpoint exists. */
export const resultsQuery = queryOptions({
  queryKey: ["results"],
  queryFn: async (): Promise<Result[]> => [],
  staleTime: Infinity,
  gcTime: Infinity,
});

export function resetSession(qc: QueryClient) {
  qc.removeQueries({ queryKey: ["plan"] });
  qc.removeQueries({ queryKey: ["case"] });
  qc.setQueryData(resultsQuery.queryKey, []);
}
