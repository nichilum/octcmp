import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { resetSession } from "../api";

export const Route = createFileRoute("/")({ component: Start });

function Start() {
  const qc = useQueryClient();
  const navigate = useNavigate();

  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-6 px-6">
      <h1 className="text-3xl font-semibold">Match the scan to the eye</h1>
      <p className="leading-relaxed text-muted">
        Each case shows one fundus image and two OCT volumes. Scroll, drag or
        use the arrow keys to move through the B-scans, then pick the volume
        that belongs to the fundus image. You can’t go back to a case once you
        submit.
      </p>
      <button
        onClick={() => {
          resetSession(qc);
          navigate({ to: "/case/$round", params: { round: "1" } });
        }}
        className="self-start rounded-md bg-signal px-6 py-2.5 font-medium text-room"
      >
        Start first case
      </button>
    </main>
  );
}
