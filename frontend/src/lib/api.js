/** Fetch all public website data in a single request. */
export async function fetchSite(signal) {
  const response = await fetch("/api/site", {
    signal,
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    throw new Error(`GET /api/site failed with status ${response.status}`);
  }
  return response.json();
}