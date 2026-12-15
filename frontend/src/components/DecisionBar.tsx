import type { OCTVolume } from "../api";
import { Button } from "./ui/button";

type Props = {
  volumes: OCTVolume[];
  choice: string | null;
  onChoice: (volumeId: string) => void;
  onSubmit: () => void;
};

export function DecisionBar({ volumes, choice, onChoice, onSubmit }: Props) {
  return (
    <footer className="shrink-0 border-t border-line bg-background/95 backdrop-blur">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-4 px-6 py-3">
        <p id="decision-label" className="mr-auto text-sm text-muted">

        </p>

        <div
          role="radiogroup"
          aria-labelledby="decision-label"
          className="flex gap-2"
        >
          {volumes.map((v, i) => {
            const on = choice === v.id;
            return (
              <Button
                variant={on ? "default" : "outline"}
                key={v.id}
                role="radio"
                aria-checked={on}
                onClick={() => onChoice(v.id)}
              >
                Volume {String.fromCharCode(65 + i)}
              </Button>
            );
          })}
        </div>

        <Button
          variant="secondary"
          size="lg"
          onClick={onSubmit}
          disabled={!choice}
        >
          Submit answer
        </Button>
      </div>
    </footer>
  );
}
