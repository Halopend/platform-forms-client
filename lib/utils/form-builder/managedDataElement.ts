import { FormElement } from "@lib/types";
import {
  setManagedDataPresentation,
  type ManagedDataDisplay,
  type ManagedDataSelection,
} from "@lib/managedData";

export {
  chooseManagedDataQuestionType,
  DROPDOWN_MAX,
  FULL_LIST_MAX,
  type ManagedDataQuestionType,
} from "@lib/managedData";

/**
 * Entries in the "Add form element" dialog for managed data sets use the element type
 * `managedData:<reference>`, for example `managedData:crm:provinces`, optionally followed by
 * `#<selection>.<display>` (for example `#single.auto`) once the author has chosen how the
 * question is presented. Adding one creates a choice question whose options come from that data
 * set.
 */
const PREFIX = "managedData:";

export type ManagedDataElementType = `managedData:${string}`;

export type ManagedDataPresentation = {
  selection: ManagedDataSelection;
  display: ManagedDataDisplay;
};

const SELECTIONS: string[] = ["single", "multiple"];
const DISPLAYS: string[] = ["auto", "dropdown", "list", "search"];

export const toManagedDataElementType = (
  ref: string,
  presentation?: ManagedDataPresentation
): ManagedDataElementType =>
  `${PREFIX}${ref}${presentation ? `#${presentation.selection}.${presentation.display}` : ""}`;

/**
 * The data set reference, and the presentation when one was chosen, of a `managedData:`
 * element type; undefined for any other type.
 */
export const parseManagedDataElementType = (
  type: string | undefined
): { ref: string; presentation?: ManagedDataPresentation } | undefined => {
  if (!type || !type.startsWith(PREFIX)) return undefined;
  const [ref, chosen] = type.slice(PREFIX.length).split("#", 2);
  if (!ref) return undefined;
  const [selection, display] = (chosen ?? "").split(".");
  return SELECTIONS.includes(selection) && DISPLAYS.includes(display)
    ? {
        ref,
        presentation: {
          selection: selection as ManagedDataSelection,
          display: display as ManagedDataDisplay,
        },
      }
    : { ref };
};

/**
 * Makes a new question fed by a data set: its options, its presentation and, when given, its
 * title. `count` is the data set's number of options, when known.
 */
export const applyManagedDataSet = (
  item: FormElement,
  ref: string,
  {
    presentation = { selection: "single", display: "search" },
    count,
    names,
    comboboxHint,
  }: {
    presentation?: ManagedDataPresentation;
    count?: number;
    names?: { en: string; fr: string };
    comboboxHint?: { en: string; fr: string };
  } = {}
): FormElement =>
  setManagedDataPresentation(
    {
      ...item,
      properties: {
        ...item.properties,
        choices: [],
        managedChoices: ref,
        ...(names ? { titleEn: names.en, titleFr: names.fr } : {}),
      },
    },
    presentation,
    count,
    comboboxHint
  );
