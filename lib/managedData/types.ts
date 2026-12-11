/**
 * Managed data: option lists that live outside a form template.
 *
 * A choice element stores references to data sets in `managedChoices` instead of (or as well
 * as) its own `choices`. A reference is `"<sourceId>:<dataSetKey>"`. A bare key, as in every
 * template written before data sources existed ("departments"), belongs to the built-in
 * `gcforms` source.
 */

/** One option. `value` is a stable identifier when the source has one. */
export type ManagedDataItem = {
  en: string;
  fr: string;
  value?: string;
};

/** Whether a question fed by a data set takes one answer or several. */
export type ManagedDataSelection = "single" | "multiple";

/**
 * How such a question is shown: a dropdown, the full list, or a searchable list. "auto" decides
 * from the number of options.
 */
export type ManagedDataDisplay = "auto" | "dropdown" | "list" | "search";

export type ManagedDataSetInfo = {
  /** Key of the data set within its source. */
  key: string;
  en: string;
  fr: string;
  /** What a new question for this data set starts with. The maker can change both. */
  selection?: ManagedDataSelection;
  display?: ManagedDataDisplay;
};

type MaybePromise<T> = T | Promise<T>;

/**
 * A provider of data sets. Return values synchronously when the data is already in memory: the
 * renderer can then use it on first render, on the server as well as in the browser. Return a
 * promise for data that has to be fetched; it is loaded before the form is drawn (see
 * `useManagedData`).
 */
export interface ManagedDataSource {
  /** Prefix used in references. Lowercase letters, digits and "-". */
  id: string;
  en: string;
  fr: string;
  listDataSets(): MaybePromise<ManagedDataSetInfo[]>;
  /** Throws (or rejects) for an unknown key. */
  load(key: string): MaybePromise<ManagedDataItem[]>;
}

export type ManagedDataReference = {
  sourceId: string;
  key: string;
};

export type ManagedDataLoadFailure = {
  ref: string;
  error: string;
};
