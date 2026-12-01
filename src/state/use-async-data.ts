"use client";

// ============================================================================
// ASYNC DATA — one fetch machine for every owner panel.
//
// Six owner panels each hand-rolled the same implicit machine with a slightly
// different encoding: Dashboard `data|null + error:boolean`, Schedule
// `data|null + loading:boolean`, Export `pack|null` with a SILENT catch
// (a failed fetch spun forever), Expenses `.then`-only (no error state at
// all), Canteen `data|null`. Now one explicit machine:
//
//   loading ──resolve──▶ ready
//   loading ──reject───▶ error            (message shown; previous data kept)
//   ready/error ──reload()/dep change──▶ stays put until the refetch settles
//                            (last-known-good data keeps rendering, matching
//                            the old panels' no-blank-refetch behaviour)
//
// UX upgrade that falls out of the machine: error is a first-class state with
// a retry action, so Reports/Expenses can never spin forever again.
// ============================================================================

import { useEffect, useRef, useState } from "react";

export type Async<T> =
  | { phase: "loading" }
  | { phase: "ready"; data: T }
  | { phase: "error"; message: string; previous?: T };

export interface AsyncData<T> {
  state: Async<T>;
  /** Re-run the fetcher (also fired automatically when deps change). */
  reload: () => void;
}

export function useAsyncData<T>(fetcher: () => Promise<T>, deps: readonly unknown[]): AsyncData<T> {
  const [state, setState] = useState<Async<T>>({ phase: "loading" });
  const [tick, setTick] = useState(0);
  const latest = useRef(fetcher);

  // keep the newest closure without re-fetching (declared BEFORE the fetch
  // effect so the fresh fetcher is in place before any (re)fetch fires)
  useEffect(() => {
    latest.current = fetcher;
  });

  useEffect(() => {
    let cancelled = false;
    // transitions fire from the async callbacks only — state stays put while
    // a refetch is in flight so the panel never blanks or flashes a spinner
    latest
      .current()
      .then((data) => {
        if (!cancelled) setState({ phase: "ready", data });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const message = err instanceof Error ? err.message : "Something went wrong";
        setState((s) =>
          s.phase === "ready"
            ? { phase: "error", message, previous: s.data }
            : s.phase === "error"
              ? { phase: "error", message, previous: s.previous }
              : { phase: "error", message },
        );
      });
    return () => {
      cancelled = true;
    };
  }, [...deps, tick]);

  const reload = () => setTick((t) => t + 1);
  return { state, reload };
}

// ---- derived readers -------------------------------------------------------

/** The data to render: current when ready, last-known-good otherwise. */
export function asyncData<T>(s: Async<T>): T | null {
  if (s.phase === "ready") return s.data;
  if (s.phase === "error") return s.previous ?? null;
  return null;
}

/** True only for the very first load with nothing to show yet. */
export function asyncBooting<T>(s: Async<T>): boolean {
  return s.phase === "loading";
}
