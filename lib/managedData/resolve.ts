import { loadManagedData, getManagedDataItems, toManagedDataRefs } from "./registry";
import type { ManagedDataLoadFailure } from "./types";

type Json = Record<string, unknown>;

export class ManagedDataResolveError extends Error {
  constructor(public failures: ManagedDataLoadFailure[]) {
    super(
      "Managed data could not be loaded: " +
        failures.map(({ ref, error }) => `${ref} (${error})`).join(", ")
    );
  }
}

/**
 * Returns a copy of a form in which every managed data reference is replaced by the options it
 * resolves to now. The copy needs no data source to render, which suits renderers that cannot
 * reach the sources (a PDF generator, an offline export).
 *
 * Each resolved element keeps its references in `managedChoicesResolved` and, aligned with
 * `choices`, the stable value of each option in `managedChoiceValues` ("" when the source has
 * none). Throws ManagedDataResolveError if any data set cannot be loaded.
 */
export const resolveManagedData = async <T extends { elements?: unknown }>(form: T): Promise<T> => {
  const copy = JSON.parse(JSON.stringify(form)) as T;
  const targets: Json[] = [];
  const visit = (list: unknown) => {
    if (!Array.isArray(list)) return;
    for (const element of list as { properties?: Json }[]) {
      if (!element?.properties) continue;
      if (toManagedDataRefs(element.properties.managedChoices).length > 0) {
        targets.push(element.properties);
      }
      visit(element.properties.subElements);
    }
  };
  visit(copy.elements);

  const refs = [...new Set(targets.flatMap((p) => toManagedDataRefs(p.managedChoices)))];
  const failures = await loadManagedData(refs);
  if (failures.length > 0) throw new ManagedDataResolveError(failures);

  for (const properties of targets) {
    const elementRefs = toManagedDataRefs(properties.managedChoices);
    const own = Array.isArray(properties.choices) ? (properties.choices as Json[]) : [];
    const items = elementRefs.flatMap((ref) => getManagedDataItems(ref) ?? []);
    properties.choices = [...own, ...items.map(({ en, fr }) => ({ en, fr }))];
    properties.managedChoiceValues = [...own.map(() => ""), ...items.map((item) => item.value ?? "")];
    properties.managedChoicesResolved = elementRefs;
    delete properties.managedChoices;
  }
  return copy;
};
