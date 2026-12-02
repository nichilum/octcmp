import { queryOptions  } from "@tanstack/react-query";
import type {QueryClient} from "@tanstack/react-query";

const ROUNDS = 10;
const OCT_VOLUME_SIZE = 49;
const OCT_SCAN_WIDTH = 512;
const OCT_SCAN_HEIGHT = 512;
const API_PATH = "http://localhost:8000";

export type Volume = {
  id: string;
  size: number;
  width: number;
  height: number;
  scans: string[];
};

export type Case = {
  fundusId: string;
  correctId: string;
  fundusImage: string;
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

// Accepts JSON-encoded ("abc") or plain-text ids.
async function get<T>(path: string): Promise<T> {
  const res = await fetch(API_PATH + path);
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

async function loadFundus(id: string): Promise<string> {
const image = await get<unknown>(`/data/fundus/${id}`);
if (typeof image !== "string") {
  throw new Error(`/data/fundus/${id}: expected base64-encoded PNG data`);
}
return `data:image/png;base64,${image}`;
}

async function loadVolume(id: string, scans: unknown): Promise<Volume> {
  if (
    !Array.isArray(scans) ||
    scans.length !== OCT_VOLUME_SIZE ||
    !scans.every((scan): scan is string => typeof scan === "string")
  ) {
    throw new Error(
      `expected ${OCT_VOLUME_SIZE} base64-encoded PNG scans`,
    );
  }

  return {
    id,
    size: OCT_VOLUME_SIZE,
    width: OCT_SCAN_WIDTH,
    height: OCT_SCAN_HEIGHT,
    scans: scans.map((scan) => `data:image/png;base64,${scan}`),
  };
}

async function pickDistractor(
  correctId: string,
): Promise<string> {
  for (let tries = 0; tries < 10; tries++) {
    const id = await get<string>("/data/oct/random");
    if (id === correctId) continue;
    return id;
  }
  throw new Error("Could not find a distractor volume");
}

export const caseQuery = (fundusId: string) =>
  queryOptions({
    queryKey: ["case", fundusId],
    queryFn: async (): Promise<Case> => {
      const [fundusImage, correctVolume] = await Promise.all([
        loadFundus(fundusId),
        get<unknown>(`/data/oct/${fundusId}`),
      ]);
      const otherId = await pickDistractor(fundusId);
      const otherVolume = await get<unknown>(`/data/oct/${otherId}`);
      const vols = await Promise.all([
        loadVolume(fundusId, correctVolume),
        loadVolume(otherId, otherVolume),
      ]);
      return {
        fundusId,
        correctId: fundusId,
        fundusImage,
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
