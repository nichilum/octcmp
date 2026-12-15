import { create } from "zustand";

type BScanStore = {
  linked: boolean;
  indices: Record<string, number>;
  maxIndices: Record<string, number>;
  toggleLinked: () => void;
  initialize: (label: string, size: number) => void;
  setIndex: (label: string, index: number) => void;
  reset: () => void;
};

const clamp = (value: number, max: number) =>
  Math.min(max, Math.max(0, value));

export const useBScanStore = create<BScanStore>((set) => ({
  linked: true,
  indices: {},
  maxIndices: {},

  initialize: (label, size) =>
    set((state) => {
      const max = Math.max(0, size - 1);

      return {
        indices: {
          ...state.indices,
          [label]: Math.floor(max / 2),
        },
        maxIndices: {
          ...state.maxIndices,
          [label]: max,
        },
      };
    }),

  toggleLinked: () =>
    set((state) => ({
      linked: !state.linked,
    })),

  setIndex: (label, index) =>
    set((state) => {
      const sourceMax = state.maxIndices[label] ?? 0;
      const sourceIndex = clamp(index, sourceMax);

      if (!state.linked) {
        return {
          indices: {
            ...state.indices,
            [label]: sourceIndex,
          },
        };
      }

      return {
        indices: Object.fromEntries(
          Object.keys(state.indices).map((key) => [
            key,
            clamp(sourceIndex, state.maxIndices[key] ?? 0),
          ]),
        ),
      };
    }),

  reset: () => ({
    linked: true,
    indices: {},
    maxIndices: {},
  }),
}));
