async function getJson(path, signal) {
  const response = await fetch(path, { signal, headers: { Accept: "application/json" } });
  if (!response.ok) {
    throw new Error(`GET ${path} failed with status ${response.status}`);
  }
  return response.json();
}

/** All public website data in a single request. */
export const fetchSite = (signal) => getJson("/api/site", signal);

/** Cached live stats: { github, leetcode }. */
export const fetchStats = (signal) => getJson("/api/stats", signal);