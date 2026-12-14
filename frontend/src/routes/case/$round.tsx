import { useEffect, useRef, useState } from "react";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import {
  caseQuery,
  planQuery,
  resultsQuery,
  submitResult
} from "../../api";
import type {Case, Result} from "../../api";
import { BScanViewer } from "../../components/BScanViewer";
import { DecisionBar } from "../../components/DecisionBar";

export const Route = createFileRoute("/case/$round")({
  loader: async ({ context: { queryClient }, params }) => {
    const plan = await queryClient.ensureQueryData(planQuery);
    const id = plan[Number(params.round) - 1];
    if (!id) throw redirect({ to: "/results" });
    await queryClient.ensureQueryData(caseQuery(id));
  },
  component: CasePage,
});

function CasePage() {
  const round = Number(Route.useParams().round);
  const { data: plan } = useSuspenseQuery(planQuery);
  const { data: c } = useSuspenseQuery(caseQuery(plan[round - 1]));
  return (
    <CaseView
      key={c.fundusId}
      c={c}
      round={round}
      total={plan.length}
      nextFundusId={plan[round]}
    />
  );
}

function CaseView({
  c,
  round,
  total,
  nextFundusId,
}: {
  c: Case;
  round: number;
  total: number;
  nextFundusId?: string;
}) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const startedAt = useRef(performance.now());

  const [idx, setIdx] = useState<[number, number]>(() => [
    Math.floor(c.volumes[0].size / 2),
    Math.floor(c.volumes[1].size / 2),
  ]);
  const seen = useRef<[Set<number>, Set<number>]>([
    new Set([idx[0]]),
    new Set([idx[1]]),
  ]);
  const [choice, setChoice] = useState<string | null>(null);

  // Warm up the next case's metadata while the reader works on this one.
  useEffect(() => {
    if (nextFundusId) qc.query(caseQuery(nextFundusId));
  }, [qc, nextFundusId]);

  const setIndex = (v: 0 | 1) => (i: number) => {
    seen.current[v].add(i);
    setIdx((prev) => (v === 0 ? [i, prev[1]] : [prev[0], i]));
  };

  const submit = () => {
    if (!choice) return;
    const result: Result = {
      fundusId: c.fundusId,
      chosenId: choice,
      correctId: c.correctId,
      correct: choice === c.correctId,
      timeMs: Math.round(performance.now() - startedAt.current),
      coverage: {
        [c.volumes[0].id]: seen.current[0].size / c.volumes[0].size,
        [c.volumes[1].id]: seen.current[1].size / c.volumes[1].size,
      },
    };
    qc.setQueryData<Result[]>(resultsQuery.queryKey, (prev = []) => [
      ...prev,
      result,
    ]);

    if (!nextFundusId) {
      submitResult(qc);
    }

    navigate(
      nextFundusId
        ? { to: "/case/$round", params: { round: String(round + 1) } }
        : { to: "/results" },
    );
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between px-6 py-3">
          <h1 className="font-medium">
            Case {round} of {total}
          </h1>
          <div
            className="h-1 w-48 bg-line"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={round - 1}
          >
            <div
              className="h-full bg-signal"
              style={{ width: `${((round - 1) / total) * 100}%` }}
            />
          </div>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-[1600px] flex-1 content-start gap-4 px-6 py-4 lg:grid-cols-[1.1fr_1fr_1fr]">
        <figure className="overflow-hidden rounded-md border border-line bg-panel">
          <figcaption className="px-4 py-2 font-medium">
            Fundus image
          </figcaption>
          <div className="bg-black">
            <img
              src={c.fundusImage}
              alt="Fundus photograph"
              className="mx-auto max-h-[calc(100dvh-11rem)] w-full object-contain"
            />
          </div>
        </figure>

        {c.volumes.map((v, i) => (
          <BScanViewer
            key={v.id}
            volume={v}
            label={i === 0 ? "A" : "B"}
            index={idx[i]}
            onIndexChange={setIndex(i as 0 | 1)}
          />
        ))}
      </main>

      <DecisionBar
        volumes={c.volumes}
        choice={choice}
        onChoice={setChoice}
        onSubmit={submit}
      />
    </div>
  );
}
