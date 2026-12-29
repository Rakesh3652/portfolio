let supported;

/** True when the browser has WebGL 2 and the visitor has not asked to save data. Checked once. */
export function canRunWorld() {
  if (supported === undefined) {
    try {
      const context = document.createElement("canvas").getContext("webgl2");
      supported = Boolean(context) && !navigator.connection?.saveData;
      context?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
      supported = false;
    }
  }
  return supported;
}
