"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { getManagedDataVersion, listManagedDataSets, subscribeManagedData } from "./registry";
import { ManagedDataSetInfo } from "./types";

export type ManagedDataSetListing = ManagedDataSetInfo & { ref: string; sourceId: string };

/**
 * The data sets every registered source offers, refreshed when sources are added or removed.
 * `undefined` until the first listing arrives.
 */
export const useManagedDataSets = (): ManagedDataSetListing[] | undefined => {
  const version = useSyncExternalStore(
    subscribeManagedData,
    getManagedDataVersion,
    getManagedDataVersion
  );
  const [sets, setSets] = useState<ManagedDataSetListing[]>();

  useEffect(() => {
    let current = true;
    void listManagedDataSets().then((listed) => {
      if (!current) return;
      // Keep the previous array when nothing changed, so consumers do not re-render.
      setSets((previous) =>
        previous && JSON.stringify(previous) === JSON.stringify(listed) ? previous : listed
      );
    });
    return () => {
      current = false;
    };
  }, [version]);

  return sets;
};
