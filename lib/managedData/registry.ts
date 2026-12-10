import type { PropertyChoices } from "@lib/types";
import type {
  ManagedDataItem,
  ManagedDataLoadFailure,
  ManagedDataReference,
  ManagedDataSetInfo,
  ManagedDataSource,
} from "./types";

/** Source that owns references written without a prefix. */
export const DEFAULT_SOURCE_ID = "gcforms";

const SOURCE_ID = /^[a-z][a-z0-9-]*$/;

type Entry =
  | { status: "loading"; promise: Promise<ManagedDataItem[]> }
  | { status: "loaded"; items: ManagedDataItem[] }
  | { status: "failed"; error: string };

const sources = new Map<string, ManagedDataSource>();
const entries = new Map<string, Entry>();
const listeners = new Set<() => void>();
let version = 0;

const changed = () => {
  version += 1;
  listeners.forEach((listener) => listener());
};

const isPromise = <T>(value: T | Promise<T>): value is Promise<T> =>
  typeof (value as Promise<T>)?.then === "function";

const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

// ---------------------------------------------------------------------------------------------
// Sources
// ---------------------------------------------------------------------------------------------

/** Adds a source, replacing any source with the same id. Its cached data sets are dropped. */
export const registerManagedDataSource = (source: ManagedDataSource) => {
  if (!SOURCE_ID.test(source.id)) {
    throw new Error(`Invalid managed data source id "${source.id}"`);
  }
  sources.set(source.id, source);
  for (const ref of [...entries.keys()]) {
    if (parseManagedDataRef(ref).sourceId === source.id) entries.delete(ref);
  }
  changed();
};

export const unregisterManagedDataSource = (id: string) => {
  if (!sources.delete(id)) return;
  for (const ref of [...entries.keys()]) {
    if (parseManagedDataRef(ref).sourceId === id) entries.delete(ref);
  }
  changed();
};

export const getManagedDataSources = (): ManagedDataSource[] => [...sources.values()];

// ---------------------------------------------------------------------------------------------
// References
// ---------------------------------------------------------------------------------------------

export const parseManagedDataRef = (ref: string): ManagedDataReference => {
  const at = ref.indexOf(":");
  return at === -1
    ? { sourceId: DEFAULT_SOURCE_ID, key: ref }
    : { sourceId: ref.slice(0, at), key: ref.slice(at + 1) };
};

/** Canonical reference; built-in data sets keep the bare form older templates use. */
export const formatManagedDataRef = ({ sourceId, key }: ManagedDataReference) =>
  sourceId === DEFAULT_SOURCE_ID ? key : `${sourceId}:${key}`;

/** Normalises the `managedChoices` property, which may be a string or a list. */
export const toManagedDataRefs = (managedChoices: unknown): string[] => {
  if (typeof managedChoices === "string") return managedChoices ? [managedChoices] : [];
  if (!Array.isArray(managedChoices)) return [];
  return managedChoices.filter((ref): ref is string => typeof ref === "string" && ref !== "");
};

type ElementLike = { properties?: { managedChoices?: unknown; subElements?: unknown } };

/** Every reference used by a list of form elements, including dynamic row sub-elements. */
export const collectManagedDataRefs = (elements: unknown): string[] => {
  const found = new Set<string>();
  const visit = (list: unknown) => {
    if (!Array.isArray(list)) return;
    for (const element of list as ElementLike[]) {
      toManagedDataRefs(element?.properties?.managedChoices).forEach((ref) => found.add(ref));
      visit(element?.properties?.subElements);
    }
  };
  visit(elements);
  return [...found];
};

// ---------------------------------------------------------------------------------------------
// Data
// ---------------------------------------------------------------------------------------------

const start = (ref: string): Entry => {
  const existing = entries.get(ref);
  if (existing) return existing;

  const { sourceId, key } = parseManagedDataRef(ref);
  const source = sources.get(sourceId);
  let entry: Entry;
  if (!source) {
    entry = { status: "failed", error: `No managed data source "${sourceId}"` };
  } else {
    try {
      const result = source.load(key);
      if (isPromise(result)) {
        const promise = result.then(
          (items) => {
            entries.set(ref, { status: "loaded", items });
            changed();
            return items;
          },
          (error: unknown) => {
            entries.set(ref, { status: "failed", error: message(error) });
            changed();
            throw error;
          }
        );
        // Callers that only read synchronously must not see an unhandled rejection.
        promise.catch(() => undefined);
        entry = { status: "loading", promise };
      } else {
        entry = { status: "loaded", items: result };
      }
    } catch (error) {
      entry = { status: "failed", error: message(error) };
    }
  }
  entries.set(ref, entry);
  return entry;
};

/**
 * Options of a data set if they are available now, otherwise undefined. Starts loading a data
 * set that has not been requested yet. Safe to call while rendering.
 */
export const getManagedChoices = (ref: string): PropertyChoices[] | undefined => {
  const entry = start(ref);
  return entry.status === "loaded" ? entry.items.map(({ en, fr }) => ({ en, fr })) : undefined;
};

/** Items of a loaded data set, with their stable values. */
export const getManagedDataItems = (ref: string): ManagedDataItem[] | undefined => {
  const entry = start(ref);
  return entry.status === "loaded" ? entry.items : undefined;
};

export const getManagedDataFailure = (ref: string): string | undefined => {
  const entry = entries.get(ref);
  return entry?.status === "failed" ? entry.error : undefined;
};

export const isManagedDataSettled = (ref: string) => start(ref).status !== "loading";

/** Loads data sets and reports the ones that could not be loaded. Never rejects. */
export const loadManagedData = async (refs: string[]): Promise<ManagedDataLoadFailure[]> => {
  await Promise.allSettled(
    refs.map((ref) => {
      const entry = start(ref);
      return entry.status === "loading" ? entry.promise : undefined;
    })
  );
  return refs.flatMap((ref) => {
    const error = getManagedDataFailure(ref);
    return error ? [{ ref, error }] : [];
  });
};

/** Data sets offered by every source, as references with display names. */
export const listManagedDataSets = async (): Promise<
  (ManagedDataSetInfo & { ref: string; sourceId: string })[]
> => {
  const lists = await Promise.all(
    getManagedDataSources().map(async (source) => {
      try {
        const sets = await source.listDataSets();
        return sets.map((set) => ({
          ...set,
          sourceId: source.id,
          ref: formatManagedDataRef({ sourceId: source.id, key: set.key }),
        }));
      } catch {
        return [];
      }
    })
  );
  return lists.flat();
};

/** Drops cached data sets so they are loaded again on next use. */
export const clearManagedDataCache = () => {
  entries.clear();
  changed();
};

export const subscribeManagedData = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** Increases whenever a source is added or removed or a data set finishes loading. */
export const getManagedDataVersion = () => version;
