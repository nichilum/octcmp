import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { resultsQuery } from "../api";

export const Route = createFileRoute("/results")({ component: Results });

function Results() {
  const { data: results = [] } = useQuery(resultsQuery);
  const correct = results.filter((r) => r.correct).length;
  const times = results.map((r) => r.timeMs).sort((a, b) => a - b);
  const median = times.length ? times[Math.floor(times.length / 2)] : 0;

  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col justify-center gap-6 px-6 py-10">
      <h1 className="text-3xl font-semibold">
        {correct} of {results.length} correct
      </h1>
      <p className="text-foreground">
        Median time per case: {(median / 1000).toFixed(1)} s
      </p>

      <table className="w-full text-left text-sm">
        <thead className="text-foreground">
          <tr className="border-b border-line">
            <th className="py-2 font-normal">Case</th>
            <th className="font-normal">Answer</th>
            <th className="font-normal">Time</th>
            {/* <th className="font-normal">B-scans viewed</th> */}
          </tr>
        </thead>
        <tbody>
          {results.map((r, i) => (
            <tr key={r.fundusId} className="border-b border-line">
              <td className="py-2">{i + 1}</td>
              <td className={r.correct ? "text-emerald-400" : "text-red-400"}>
                {r.correct ? "Correct" : "Incorrect"}
              </td>
              <td>{(r.timeMs / 1000).toFixed(1)} s</td>
 {/*              <td>
                {Object.values(r.coverage)
                  .map((f) => `${Math.round(f * 100)}%`)
                  .join(" / ")}
              </td> */}
            </tr>
          ))}
        </tbody>
      </table>

      <Link
        to="/"
        className="self-start text-signal underline underline-offset-4"
      >
        Start over
      </Link>
    </main>
  );
}
