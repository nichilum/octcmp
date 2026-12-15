import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { caseQuery, planQuery, resultsQuery, submitResult } from "../../api";
import type { Case, Result } from "../../api";
import { BScanViewer } from "../../components/BScanViewer";
import { DecisionBar } from "../../components/DecisionBar";
import { ModeToggle } from "#/components/ModeToggle";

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

  const volumes = useMemo(
    () =>
      [c.correctVolume, ...c.incorrectVolumes].sort(() => Math.random() - 0.5),
    [c.correctVolume, c.incorrectVolumes],
  );

  const [choice, setChoice] = useState<string | null>(null);

  // Warm up the next case's metadata while the reader works on this one.
  useEffect(() => {
    if (nextFundusId) qc.query(caseQuery(nextFundusId));
  }, [qc, nextFundusId]);

  const submit = () => {
    if (!choice) return;
    const result: Result = {
      fundusId: c.fundusId,
      chosenId: choice,
      correctId: c.correctId,
      correct: choice === c.correctId,
      timeMs: Math.round(performance.now() - startedAt.current),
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
    <div className="flex min-h-dvh flex-col h-dvh overflow-hidden">
      <header className="shrink-0 border-b border-muted">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between px-6 py-3">
          <h1 className="font-medium">
            Case {round} of {total}
          </h1>
          <div
            className="h-1 w-52 bg-muted rounded-full"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={round - 1}
          >
            <div
              className="h-full bg-primary rounded-full"
              style={{ width: `${((round - 1) / total) * 100}%` }}
            />
          </div>
          <ModeToggle />
        </div>
      </header>

      <main className="mx-auto grid min-h-0 w-full max-w-[1600px] flex-1 grid-rows-[minmax(0,0.9fr)_minmax(0,1fr)] gap-4 overflow-hidden px-6 py-4">
        <figure className="flex min-h-0 w-full flex-col overflow-hidden rounded-md border border-line bg-background">
          <figcaption className="shrink-0 px-4 py-2 font-medium">
            Fundus image
          </figcaption>

          <div className="flex min-h-0 flex-1 justify-center bg-black">
            <img
              src={c.fundusImage}
              alt="Fundus photograph"
              className="h-full max-w-full object-contain"
            />
          </div>
        </figure>

        <div
          className="grid min-h-0 gap-4 overflow-hidden"
          style={{
            gridTemplateColumns: `repeat(${volumes.length}, minmax(0, 1fr))`,
          }}
        >
          {volumes.map((volume, index) => (
            <BScanViewer
              key={volume.id}
              volume={volume}
              label={String.fromCharCode(65 + index)}
            />
          ))}
        </div>
      </main>

      <DecisionBar
        volumes={volumes}
        choice={choice}
        onChoice={setChoice}
        onSubmit={submit}
      />
    </div>
  );
}
