import { useSyncExternalStore } from "react";
import { getRepeatingSetTargets, subscribeRepeatingSetTargets } from "./index";

/** The tables a repeating set may map to, kept current. */
export const useRepeatingSetTargets = () =>
  useSyncExternalStore(subscribeRepeatingSetTargets, getRepeatingSetTargets, getRepeatingSetTargets);
