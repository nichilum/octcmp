import { queryOptions  } from "@tanstack/react-query";
import type {QueryClient} from "@tanstack/react-query";

const ROUNDS = 10;
const OCT_SCAN_WIDTH = 512;
const OCT_SCAN_HEIGHT = 512;
const API_PATH = "http://localhost:8000";

type FundusImage = {
  id: string;
  oct_volume_id: string | null;
  image_data?: string;
};

type OCTVolume = {
  id: string;
  image_data?: string[];
};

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

export type SubmitResult = {
  numCases: number;
  numCorrectCases: number;
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(API_PATH + path);
  if (!res.ok) {
    const detail = await res.text();
    throw new Error(`${path}: ${res.status}${detail ? ` ${detail}` : ""}`);
  }
  return (await res.json()) as T;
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
  queryFn: async () => {
    const params = new URLSearchParams({
      random: "true",
      unique_patients: "true",
      has_oct_volume: "true",
      limit: String(ROUNDS),
    });
    const images = await get<FundusImage[]>(`/data/fundus_images?${params}`);
    return [...new Set(images.map((image) => image.id))];
  },
  staleTime: Infinity,
  gcTime: Infinity,
});

async function loadFundus(id: string): Promise<{
  image: string;
  octVolumeId: string;
}> {
  const path = `/data/fundus_images/${encodeURIComponent(id)}?image_data=true`;
  const fundus = await get<FundusImage>(path);
  if (typeof fundus.image_data !== "string") {
    throw new Error(`${path}: expected base64-encoded PNG data`);
  }
  if (typeof fundus.oct_volume_id !== "string") {
    throw new Error(`${path}: fundus image is not linked to an OCT volume`);
  }
  return {
    image: `data:image/png;base64,${fundus.image_data}`,
    octVolumeId: fundus.oct_volume_id,
  };
}

async function loadVolume(volume: OCTVolume): Promise<Volume> {
  const scans = volume.image_data;
  if (
    !Array.isArray(scans) ||
    scans.length === 0 ||
    !scans.every((scan): scan is string => typeof scan === "string")
  ) {
    throw new Error(
      `/data/oct_volumes/${volume.id}: expected base64-encoded PNG scans`,
    );
  }

  return {
    id: volume.id,
    size: scans.length,
    width: OCT_SCAN_WIDTH,
    height: OCT_SCAN_HEIGHT,
    scans: scans.map((scan) => `data:image/png;base64,${scan}`),
  };
}

async function pickDistractor(correctId: string): Promise<OCTVolume> {
  const params = new URLSearchParams({
    random: "true",
    has_fundus_image: "true",
    limit: "2",
  });
  const volumes = await get<OCTVolume[]>(`/data/oct_volumes?${params}`);
  const distractor = volumes.find((volume) => volume.id !== correctId);
  if (!distractor) {
    throw new Error("Could not find a distractor volume");
  }
  return get<OCTVolume>(
    `/data/oct_volumes/${encodeURIComponent(distractor.id)}?image_data=true`,
  );
}

export const caseQuery = (fundusId: string) =>
  queryOptions({
    queryKey: ["case", fundusId],
    queryFn: async (): Promise<Case> => {
      const { image: fundusImage, octVolumeId } = await loadFundus(fundusId);
      const [correctVolume, otherVolume] = await Promise.all([
        get<OCTVolume>(
          `/data/oct_volumes/${encodeURIComponent(octVolumeId)}?image_data=true`,
        ),
        pickDistractor(octVolumeId),
      ]);
      const vols = await Promise.all([
        loadVolume(correctVolume),
        loadVolume(otherVolume),
      ]);
      return {
        fundusId,
        correctId: octVolumeId,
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

export const submitResult = async(
  qc: QueryClient,
) => {
  const results = qc.getQueryData<Result[]>(resultsQuery.queryKey) ?? [];
  const numCases = results.length;
  const numCorrectCases = results.filter((r) => r.correct).length;

  const res = await fetch(API_PATH + "/data/tests", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ "num_cases": numCases, "num_correct_cases": numCorrectCases }),
  });

  if (!res.ok) {
    const detail = await res.text();
    throw new Error(`/submit: ${res.status}${detail ? ` ${detail}` : ""}`);
  }
};
