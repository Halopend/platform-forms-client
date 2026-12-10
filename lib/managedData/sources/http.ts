import type { ManagedDataItem, ManagedDataSetInfo, ManagedDataSource } from "../types";

/**
 * A source backed by a JSON endpoint:
 *   GET {baseUrl}            -> ManagedDataSetInfo[]
 *   GET {baseUrl}/{key}      -> ManagedDataItem[]
 * An example of an asynchronous source; anything that can produce those two answers (a CRM,
 * a reference data service, a database behind an API route) can implement the interface.
 */
export const createHttpManagedDataSource = (options: {
  id: string;
  en: string;
  fr: string;
  baseUrl: string;
  init?: RequestInit;
  fetch?: typeof fetch;
}): ManagedDataSource => {
  const get = async <T>(url: string): Promise<T> => {
    const response = await (options.fetch ?? fetch)(url, options.init);
    if (!response.ok) throw new Error(`${response.status} ${response.statusText} for ${url}`);
    return (await response.json()) as T;
  };
  const base = options.baseUrl.replace(/\/$/, "");
  return {
    id: options.id,
    en: options.en,
    fr: options.fr,
    listDataSets: () => get<ManagedDataSetInfo[]>(base),
    load: (key) => get<ManagedDataItem[]>(`${base}/${encodeURIComponent(key)}`),
  };
};
