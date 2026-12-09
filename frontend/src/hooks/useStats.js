import { useEffect, useState } from "react";
import { fetchStats } from "../lib/api";

/** Load /api/stats once. Returns { data, error, loading }. */
export function useStats() {
  const [state, setState] = useState({ data: null, error: null, loading: true });

  useEffect(() => {
    const controller = new AbortController();
    fetchStats(controller.signal)
      .then((data) => setState({ data, error: null, loading: false }))
      .catch((error) => {
        if (error.name === "AbortError") return;
        setState({ data: null, error, loading: false });
      });
    return () => controller.abort();
  }, []);

  return state;
}