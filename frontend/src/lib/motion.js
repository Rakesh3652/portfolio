import { createContext } from "react";

/** True inside containers that do not scroll the window (the 3D room's panels), where scroll-triggered animations never fire. */
export const StaticMotion = createContext(false);
