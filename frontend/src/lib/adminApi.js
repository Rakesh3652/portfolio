/** Calls to admin endpoints. The session cookie is sent automatically (same origin). */
async function request(path, { method = "GET", body, csrf } = {}) {
  const headers = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (csrf) headers["X-CSRF-Token"] = csrf;

  const response = await fetch(path, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    credentials: "same-origin",
  });

  let data = null;
  try {
    data = await response.json();
  } catch {
    // empty or non-JSON body
  }
  if (!response.ok) {
    const error = new Error(typeof data?.detail === "string" ? data.detail : `Request failed (${response.status})`);
    error.status = response.status;
    throw error;
  }
  return data;
}

export const getMe = () => request("/api/auth/me");
export const logout = (csrf) => request("/api/auth/logout", { method: "POST", csrf });
export { request as adminRequest };