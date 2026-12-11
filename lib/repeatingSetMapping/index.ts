// Where the rows of a repeating set may be saved: tables a host (such as the Dataverse control)
// offers, chosen per repeating set under its Advanced settings. GC Forms itself offers none; the
// choice is kept on the element as `repeatingSetMapping`, a reference "<sourceId>:<key>" the host
// resolves to a table. Nothing here saves rows: that is the host's work after a submission.
export interface RepeatingSetTarget {
  /** "<sourceId>:<key>", for example "dataverse:projectExamples". */
  ref: string;
  en: string;
  fr: string;
}

// The same shape the template schema accepts (repeatingSetMappingRef).
const REF = /^[a-z][a-z0-9-]*:[A-Za-z0-9_.~-]+$/;

let targets: readonly RepeatingSetTarget[] = [];
const listeners = new Set<() => void>();

/** Replaces the tables on offer. Malformed or repeated references are left out. */
export const setRepeatingSetTargets = (next: readonly RepeatingSetTarget[] | undefined) => {
  const seen = new Set<string>();
  targets = (next ?? []).filter((target) => {
    // 200 characters, as the template schema allows.
    if (!target || target.ref.length > 200 || !REF.test(target.ref) || seen.has(target.ref)) return false;
    seen.add(target.ref);
    return typeof target.en === "string" && target.en.trim() !== "";
  });
  listeners.forEach((listener) => listener());
};

export const getRepeatingSetTargets = () => targets;

export const subscribeRepeatingSetTargets = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** A target's name in the given language, falling back to English. */
export const repeatingSetTargetName = (target: RepeatingSetTarget, lang: string) =>
  (lang === "fr" ? target.fr : target.en) || target.en;
