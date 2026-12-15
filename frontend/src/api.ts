import { queryOptions } from "@tanstack/react-query";
import type { QueryClient } from "@tanstack/react-query";

const ROUNDS = 10;
export const OCT_SCAN_WIDTH = 512;
export const OCT_SCAN_HEIGHT = 512;
const API_PATH = "http://localhost:8000";

type FundusImage = {
  id: string;
  oct_volume_id: string | null;
  image_data?: string;
};

export type OCTVolume = {
  id: string;
  image_data?: string[];
};

export type Case = {
  fundusId: string;
  correctId: string;
  fundusImage: string;
  correctVolume: OCTVolume;
  incorrectVolumes: OCTVolume[];
};

export type Result = {
  fundusId: string;
  chosenId: string;
  correctId: string;
  correct: boolean;
  timeMs: number;
  // coverage: Record<string, number>; // volume id -> fraction of B-scans viewed
};

export type SubmitResult = {
  numCases: number;
  numCorrectCases: number;
};

async function get<T>(path: string): Promise<T> {
  const res = await fetch(API_PATH + path);
  if (!res.ok) {
    const detail = await res.text();
    throw new Error(`${path}: ${res.status}${detail ? ` ${detail}` : ""}`);
  }
  return (await res.json()) as T;
}

function toImageSrc(value: string): string {
  if (
    value.startsWith("data:") ||
    value.startsWith("http://") ||
    value.startsWith("https://") ||
    value.startsWith("blob:")
  ) {
    return value;
  }

  return `data:image/png;base64,${value}`;
}

function normalizeVolume(volume: OCTVolume): OCTVolume {
  return {
    ...volume,
    image_data: volume.image_data?.map(toImageSrc) ?? [],
  };
}

const PLAN_KEY = "oct-plan";
export const planQuery = queryOptions({
  queryKey: ["plan"],
  queryFn: async () => {
    const saved = sessionStorage.getItem(PLAN_KEY);

    if (saved) {
      return JSON.parse(saved) as string[];
    }

    const params = new URLSearchParams({
      random: "true",
      unique_patients: "true",
      has_oct_volume: "true",
      limit: String(ROUNDS),
    });
    const images = await get<FundusImage[]>(`/data/fundus_images?${params}`);

    const plan = [...new Set(images.map((image) => image.id))];
    sessionStorage.setItem(PLAN_KEY, JSON.stringify(plan));
    return plan;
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
  return {
    image: toImageSrc(fundus.image_data ?? ""),
    octVolumeId: fundus.oct_volume_id ?? "",
  };
}

async function loadIncorrectVolumes(
  correctId: string,
  amount: number,
): Promise<OCTVolume[]> {
  const params = new URLSearchParams({
    random: "true",
    has_fundus_image: "true",
    limit: amount.toString(),
    not_fundus_image_id: correctId,
    image_data: "true",
  });
  const volumes = await get<OCTVolume[]>(`/data/oct_volumes?${params}`);
  if (volumes.length === 0) {
    throw new Error(
      `/data/oct_volumes?${params}: expected at least one distractor volume`,
    );
  }

  return volumes;
}

export const caseQuery = (fundusId: string) =>
  queryOptions({
    queryKey: ["case", fundusId],
    queryFn: async (): Promise<Case> => {
      const { image: fundusImage, octVolumeId } = await loadFundus(fundusId);
      const [rawCorrectVolume, rawIncorrectVolumes] = await Promise.all([
        get<OCTVolume>(
          `/data/oct_volumes/${encodeURIComponent(octVolumeId)}?image_data=true`,
        ),
        loadIncorrectVolumes(octVolumeId, 2), // INFO: Hardcoded to 2 distractors for now, but could be made configurable in the future
      ]);

      const correctVolume = normalizeVolume(rawCorrectVolume);
      const incorrectVolumes = rawIncorrectVolumes.map(normalizeVolume);

      return {
        fundusId,
        fundusImage,
        correctId: octVolumeId,
        correctVolume,
        incorrectVolumes,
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

export const submitResult = async (qc: QueryClient) => {
  const results = qc.getQueryData<Result[]>(resultsQuery.queryKey) ?? [];
  const numCases = results.length;
  const numCorrectCases = results.filter((r) => r.correct).length;

  const res = await fetch(API_PATH + "/data/tests", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      num_cases: numCases,
      num_correct_cases: numCorrectCases,
    }),
  });

  if (!res.ok) {
    const detail = await res.text();
    throw new Error(`/submit: ${res.status}${detail ? ` ${detail}` : ""}`);
  }
};
