import type { Volume } from "../api";

type Props = {
  volumes: [Volume, Volume];
  choice: string | null;
  onChoice: (volumeId: string) => void;
  onSubmit: () => void;
};

export function DecisionBar({ volumes, choice, onChoice, onSubmit }: Props) {
  return (
    <footer className="sticky bottom-0 border-t border-line bg-room/95 backdrop-blur">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-4 px-6 py-3">
        <p id="decision-label" className="mr-auto text-sm text-muted">
          Which volume belongs to this fundus image?
        </p>

        <div
          role="radiogroup"
          aria-labelledby="decision-label"
          className="flex gap-2"
        >
          {volumes.map((v, i) => {
            const on = choice === v.id;
            return (
              <button
                key={v.id}
                role="radio"
                aria-checked={on}
                onClick={() => onChoice(v.id)}
                className={`rounded-md border px-5 py-2 transition-colors ${
                  on
                    ? "border-signal bg-signal/15 text-signal"
                    : "border-line hover:border-muted"
                }`}
              >
                Volume {i === 0 ? "A" : "B"}
              </button>
            );
          })}
        </div>

        <button
          onClick={onSubmit}
          disabled={!choice}
          className="rounded-md bg-signal px-5 py-2 font-medium text-room disabled:cursor-not-allowed disabled:opacity-30"
        >
          Submit answer
        </button>
      </div>
    </footer>
  );
}
