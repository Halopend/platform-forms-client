import { FormElement, FormElementTypes } from "@lib/types";

/**
 * Entries in the "Add form element" dialog for managed data sets use the element type
 * `managedData:<reference>`, for example `managedData:crm:provinces`. Adding one creates a
 * combobox whose options come from that data set.
 */
const PREFIX = "managedData:";

export type ManagedDataElementType = `managedData:${string}`;

export const toManagedDataElementType = (ref: string): ManagedDataElementType => `${PREFIX}${ref}`;

/** The data set reference of a `managedData:` element type, or undefined for any other type. */
export const managedDataRefFromElementType = (type: string | undefined): string | undefined =>
  type && type.startsWith(PREFIX) && type.length > PREFIX.length
    ? type.slice(PREFIX.length)
    : undefined;

/** Applies a data set to a combobox: its options and, when given, its question text. */
export const applyManagedDataSet = (
  item: FormElement,
  ref: string,
  names?: { en: string; fr: string }
): FormElement => ({
  ...item,
  type: FormElementTypes.combobox,
  properties: {
    ...item.properties,
    choices: [],
    managedChoices: ref,
    ...(names ? { titleEn: names.en, titleFr: names.fr } : {}),
  },
});
