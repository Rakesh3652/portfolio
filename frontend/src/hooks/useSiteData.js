import { useEffect, useState } from "react";
import { fetchSite } from "../lib/api";

/** Load /api/site once. Returns { data, error, loading }. */
export function useSiteData() {
  const [state, setState] = useState({ data: null, error: null, loading: true });

  useEffect(() => {
    const controller = new AbortController();

    fetchSite(controller.signal)
      .then((data) => setState({ data, error: null, loading: false }))
      .catch((error) => {
        if (error.name === "AbortError") return; // component unmounted
        setState({ data: null, error, loading: false });
      });

    return () => controller.abort();
  }, []);

  return state;
}