import { FormElement, FormElementTypes } from "@lib/types";
import type { ManagedDataDisplay, ManagedDataSelection } from "@lib/managedData/types";

/**
 * Entries in the "Add form element" dialog for managed data sets use the element type
 * `managedData:<reference>`, for example `managedData:crm:provinces`, optionally followed by
 * `#<question type>` once the maker has chosen how the question is shown. Adding one creates a
 * choice question whose options come from that data set.
 */
const PREFIX = "managedData:";

export type ManagedDataElementType = `managedData:${string}`;

/** Question types that can take their options from a data set. */
export type ManagedDataQuestionType = Extract<
  FormElementTypes,
  "radio" | "checkbox" | "dropdown" | "combobox"
>;

const QUESTION_TYPES: string[] = [
  FormElementTypes.radio,
  FormElementTypes.checkbox,
  FormElementTypes.dropdown,
  FormElementTypes.combobox,
];

/** Lists up to this long are shown in full when nothing else is asked for. */
export const FULL_LIST_MAX = 6;
/** Longer lists, up to this long, use a dropdown; beyond it, a searchable list. */
export const DROPDOWN_MAX = 30;

/**
 * The question type for a data set. `display` "auto" decides from the number of options:
 * a full list for short ones, a dropdown for medium ones and a searchable list for long ones,
 * or for a list whose size is not known yet.
 *
 * Several answers are only offered as a full list of checkboxes for now: GC Forms has no
 * multiple-choice dropdown or searchable list yet. `fallback` says the request was not met.
 */
export const chooseManagedDataQuestionType = (
  count: number | undefined,
  selection: ManagedDataSelection = "single",
  display: ManagedDataDisplay = "auto"
): { type: ManagedDataQuestionType; fallback: boolean } => {
  if (selection === "multiple") {
    return { type: FormElementTypes.checkbox, fallback: display !== "auto" && display !== "list" };
  }
  switch (display) {
    case "list":
      return { type: FormElementTypes.radio, fallback: false };
    case "dropdown":
      return { type: FormElementTypes.dropdown, fallback: false };
    case "search":
      return { type: FormElementTypes.combobox, fallback: false };
    default:
      if (count === undefined || count > DROPDOWN_MAX) {
        return { type: FormElementTypes.combobox, fallback: false };
      }
      return {
        type: count <= FULL_LIST_MAX ? FormElementTypes.radio : FormElementTypes.dropdown,
        fallback: false,
      };
  }
};

export const toManagedDataElementType = (
  ref: string,
  questionType?: ManagedDataQuestionType
): ManagedDataElementType => `${PREFIX}${ref}${questionType ? `#${questionType}` : ""}`;

/**
 * The data set reference, and the question type when one was chosen, of a `managedData:`
 * element type; undefined for any other type.
 */
export const parseManagedDataElementType = (
  type: string | undefined
): { ref: string; questionType?: ManagedDataQuestionType } | undefined => {
  if (!type || !type.startsWith(PREFIX)) return undefined;
  const [ref, questionType] = type.slice(PREFIX.length).split("#", 2);
  if (!ref) return undefined;
  return questionType && QUESTION_TYPES.includes(questionType)
    ? { ref, questionType: questionType as ManagedDataQuestionType }
    : { ref };
};

/** Applies a data set to a question: its type, its options and, when given, its title. */
export const applyManagedDataSet = (
  item: FormElement,
  ref: string,
  {
    questionType = FormElementTypes.combobox,
    names,
  }: { questionType?: ManagedDataQuestionType; names?: { en: string; fr: string } } = {}
): FormElement => {
  // A combobox's own help text ("Start typing…") is wrong for the other types.
  const { descriptionEn, descriptionFr, ...properties } = item.properties;
  return {
    ...item,
    type: questionType,
    properties: {
      ...properties,
      ...(questionType === FormElementTypes.combobox ? { descriptionEn, descriptionFr } : {}),
      choices: [],
      managedChoices: ref,
      ...(names ? { titleEn: names.en, titleFr: names.fr } : {}),
    },
  };
};
