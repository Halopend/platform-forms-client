"use client";
import { useEffect, useMemo, useSyncExternalStore } from "react";
import {
  collectManagedDataRefs,
  getManagedDataFailure,
  getManagedDataVersion,
  isManagedDataSettled,
  loadManagedData,
  subscribeManagedData,
} from "./registry";

/**
 * Loads the managed data a form uses and re-renders when it arrives. `version` changes each time
 * data arrives; include it in the dependencies of anything that renders the form's elements.
 */
export const useManagedData = (elements: unknown) => {
  const version = useSyncExternalStore(
    subscribeManagedData,
    getManagedDataVersion,
    getManagedDataVersion
  );
  const refs = useMemo(() => collectManagedDataRefs(elements), [elements]);
  const key = refs.join("|");

  useEffect(() => {
    void loadManagedData(refs);
    // `key` captures the contents of `refs`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  // `version` is read so these are recomputed when data arrives.
  void version;
  const ready = refs.every(isManagedDataSettled);
  const failures = refs.flatMap((ref) => {
    const error = getManagedDataFailure(ref);
    return error ? [{ ref, error }] : [];
  });

  return { version, ready, failures };
};
