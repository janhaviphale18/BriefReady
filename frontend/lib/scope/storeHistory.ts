import type { Project } from "./model";

export interface HistoryState {
  project: Project | null;
  history: Project[];
  future: Project[];
}

export function pushHistory(state: HistoryState): Project[] {
  return state.project ? [...state.history, state.project].slice(-12) : state.history;
}

export function undoState(state: HistoryState): HistoryState | null {
  const previous = state.history[state.history.length - 1];
  if (!previous) return null;
  return {
    project: previous,
    history: state.history.slice(0, -1),
    future: state.project ? [state.project, ...state.future].slice(0, 12) : state.future,
  };
}

export function redoState(state: HistoryState): HistoryState | null {
  const next = state.future[0];
  if (!next) return null;
  return {
    project: next,
    future: state.future.slice(1),
    history: state.project ? [...state.history, state.project].slice(-12) : state.history,
  };
}
