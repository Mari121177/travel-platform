"use client";

import { useCallback, useEffect, useState } from "react";

export type RemoteState<T> =
  | { status: "loading" }
  | { status: "error"; error: unknown }
  | { status: "ready"; data: T };

/**
 * Loads data with the shared api client. Pass a loader wrapped in useCallback:
 * it runs again whenever the loader changes or reload() is called. While it refetches,
 * the previous data stays on screen and `fetching` is true.
 */
export function useRemote<T>(load: (signal: AbortSignal) => Promise<T>) {
  const [state, setState] = useState<RemoteState<T>>({ status: "loading" });
  const [fetching, setFetching] = useState(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setFetching(true);
    setState((current) =>
      current.status === "ready" ? current : { status: "loading" },
    );
    load(controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        setState({ status: "ready", data });
        setFetching(false);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setState({ status: "error", error });
        setFetching(false);
      });
    return () => controller.abort();
  }, [load, attempt]);

  const reload = useCallback(() => setAttempt((value) => value + 1), []);

  return { state, fetching, reload };
}
