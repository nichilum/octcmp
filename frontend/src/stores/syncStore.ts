import { create } from "zustand";

type Label = "A" | "B";

type BScanStore = {
  linked: boolean;
  indices: Record<Label, number>;
  toggleLinked: () => void;
  setIndex: (label: Label, index: number, max: number) => void;
  initialize: (label: Label, size: number) => void;
};

const clamp = (value: number, max: number) =>
  Math.min(max, Math.max(0, value));

export const useBScanStore = create<BScanStore>((set) => ({
  linked: true,
  indices: { A: 0, B: 0 },

  initialize: (label, size) =>
      set((state) => {
        return {
          indices: {
            ...state.indices,
            [label]: Math.floor((size - 1) / 2),
          },
        };
      }),

  toggleLinked: () =>
    set(({ linked }) => ({
      linked: !linked,
    })),

  setIndex: (label, index, max) =>
    set((state) => {
      const next = clamp(index, max);
      const other = label === "A" ? "B" : "A";

      return {
        indices: {
          ...state.indices,
          [label]: next,
          ...(state.linked ? { [other]: next } : {}),
        },
      };
    }),
}));
