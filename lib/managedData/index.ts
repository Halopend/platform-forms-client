import type { PropertyChoices } from "@lib/types";
import { registerManagedDataSource } from "./registry";
import { gcformsManagedDataSource } from "./sources/gcforms";

export * from "./types";
export * from "./registry";
export * from "./resolve";
export * from "./presentation";
export { createStaticManagedDataSource, type StaticDataSet } from "./sources/static";
export { createHttpManagedDataSource } from "./sources/http";

/** Shape of a raw data file plus named views over it (see organizations.ts, countries.ts). */
export type ManagedDataSet<T> = {
  values: T;
  filters: {
    [key: string]: (values: T) => PropertyChoices[];
  };
};

// The built-in lists are always available, on the server and in the browser.
registerManagedDataSource(gcformsManagedDataSource);
