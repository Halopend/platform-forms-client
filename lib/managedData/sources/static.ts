import type { ManagedDataItem, ManagedDataSetInfo, ManagedDataSource } from "../types";

export type StaticDataSet = ManagedDataSetInfo & { items: ManagedDataItem[] };

/**
 * A source whose data sets are held in memory. Everything is returned synchronously, so its
 * lists render on the server and on first paint like the original built-in lists.
 */
export const createStaticManagedDataSource = (
  source: { id: string; en: string; fr: string },
  dataSets: StaticDataSet[]
): ManagedDataSource => ({
  ...source,
  listDataSets: () => dataSets.map(({ key, en, fr }) => ({ key, en, fr })),
  load: (key) => {
    const set = dataSets.find((candidate) => candidate.key === key);
    if (!set) throw new Error(`Unknown managed data set "${source.id}:${key}"`);
    return set.items;
  },
});
