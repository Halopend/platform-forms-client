/**
 * How a question fed by managed data is presented. Two independent choices: whether respondents
 * pick one option or several (`ManagedDataSelection`), and whether the options are shown as a
 * dropdown, the full list or a searchable list (`ManagedDataDisplay`). "auto" decides from the
 * number of options, and keeps deciding as the list changes: the question stores
 * `managedDisplay: "auto"` and its type is settled each time the form is drawn.
 *
 * The two choices map onto GC Forms question types:
 *
 *                 dropdown   full list   searchable
 *   one option    dropdown   radio       combobox
 *   several       -          checkbox    -
 *
 * Several answers are only offered as a full list for now: there is no multiple-choice
 * dropdown or searchable list question yet.
 */
import type { FormElement } from "@gcforms/types";
import { getManagedDataItems, toManagedDataRefs } from "./registry";
import type { ManagedDataDisplay, ManagedDataSelection } from "./types";

export type ManagedDataQuestionType = "radio" | "checkbox" | "dropdown" | "combobox";

export const MANAGED_DATA_QUESTION_TYPES: readonly string[] = [
  "radio",
  "checkbox",
  "dropdown",
  "combobox",
];

/** Lists up to this long are shown in full when the display is automatic. */
export const FULL_LIST_MAX = 6;
/** Longer lists, up to this long, use a dropdown; beyond it, a searchable list. */
export const DROPDOWN_MAX = 30;

/**
 * The question type for a choice of selection and display. A list whose size is not known yet
 * gets a searchable list, which suits any size. `fallback` says the request could not be met
 * (several answers in a dropdown or searchable list).
 */
export const chooseManagedDataQuestionType = (
  count: number | undefined,
  selection: ManagedDataSelection = "single",
  display: ManagedDataDisplay = "auto"
): { type: ManagedDataQuestionType; fallback: boolean } => {
  if (selection === "multiple") {
    return { type: "checkbox", fallback: display !== "auto" && display !== "list" };
  }
  switch (display) {
    case "list":
      return { type: "radio", fallback: false };
    case "dropdown":
      return { type: "dropdown", fallback: false };
    case "search":
      return { type: "combobox", fallback: false };
    default:
      if (count === undefined || count > DROPDOWN_MAX) return { type: "combobox", fallback: false };
      return { type: count <= FULL_LIST_MAX ? "radio" : "dropdown", fallback: false };
  }
};

/** The selection and display a question stands for. */
export const managedDataPresentationOf = (
  element: Pick<FormElement, "type" | "properties">
): { selection: ManagedDataSelection; display: ManagedDataDisplay } => {
  switch (element.type) {
    case "checkbox":
      return { selection: "multiple", display: "list" };
    case "radio":
    case "dropdown":
    case "combobox":
      if (element.properties.managedDisplay === "auto") return { selection: "single", display: "auto" };
      return {
        selection: "single",
        display: element.type === "radio" ? "list" : element.type === "dropdown" ? "dropdown" : "search",
      };
    default:
      return { selection: "single", display: "auto" };
  }
};

/**
 * The number of options of a question fed by managed data: the loaded items of its data sets,
 * or, in a resolved copy of a template (see resolveManagedData), its filled-in options.
 * Undefined while any of its data sets is not loaded.
 */
export const managedDataOptionCount = (element: Pick<FormElement, "properties">) => {
  const properties = element.properties as FormElement["properties"] & {
    managedChoicesResolved?: unknown;
  };
  if (properties.managedChoicesResolved !== undefined) return properties.choices?.length ?? 0;
  const refs = toManagedDataRefs(properties.managedChoices);
  if (refs.length === 0) return undefined;
  let count = 0;
  for (const ref of refs) {
    const items = getManagedDataItems(ref);
    if (!items) return undefined;
    count += items.length;
  }
  return count;
};

/**
 * A question whose display is automatic, with the type its current number of options calls
 * for. Any other element is returned as it is, as is one whose options are not loaded yet.
 */
export const withManagedDisplay = <T extends FormElement>(element: T): T => {
  if (element.properties?.managedDisplay !== "auto") return element;
  if (!["radio", "dropdown", "combobox"].includes(element.type)) return element;
  const count = managedDataOptionCount(element);
  if (count === undefined) return element;
  const { type } = chooseManagedDataQuestionType(count, "single", "auto");
  if (type === element.type) return element;
  // A managed list is closed: drawn as a searchable list, it only accepts its own options.
  // The stored type may not be a searchable list, so its strictValue cannot be relied on.
  return {
    ...element,
    type: type as T["type"],
    properties:
      type === "combobox" ? { ...element.properties, strictValue: true } : element.properties,
  };
};

/**
 * Changes how a question fed by managed data is presented: its type, `managedDisplay`, and the
 * properties that only some types have. Its own `choices` are dropped: the template schema
 * allows managed data or choices, not both. A searchable list is strict (only its options are
 * accepted) unless the question says otherwise. `comboboxHint` is the searchable list's default help
 * text in each language: it is removed when leaving that type, and added on the way in when the
 * question has no help text of its own.
 */
export const setManagedDataPresentation = <T extends FormElement>(
  element: T,
  presentation: { selection: ManagedDataSelection; display: ManagedDataDisplay },
  count: number | undefined,
  comboboxHint?: { en: string; fr: string }
): T => {
  const { type } = chooseManagedDataQuestionType(count, presentation.selection, presentation.display);
  const auto = presentation.selection === "single" && presentation.display === "auto";
  const {
    managedDisplay: _managedDisplay,
    choices: _choices,
    strictValue,
    sortOrder,
    validation,
    descriptionEn,
    descriptionFr,
    ...rest
  } = element.properties;

  let description = { descriptionEn, descriptionFr };
  if (comboboxHint) {
    const isHint = descriptionEn === comboboxHint.en && descriptionFr === comboboxHint.fr;
    const isEmpty = !descriptionEn && !descriptionFr;
    if (type !== "combobox" && isHint) description = { descriptionEn: "", descriptionFr: "" };
    if (type === "combobox" && isEmpty) {
      description = { descriptionEn: comboboxHint.en, descriptionFr: comboboxHint.fr };
    }
  }

  const properties: FormElement["properties"] = {
    ...rest,
    ...description,
    ...(validation
      ? {
          // "Require every option" exists for checkboxes only.
          validation:
            type === "checkbox"
              ? validation
              : (({ all: _all, ...kept }) => kept)(validation as typeof validation & { all?: boolean }),
        }
      : {}),
    ...(type === "combobox" ? { strictValue: strictValue ?? true } : {}),
    ...(type === "dropdown" && sortOrder !== undefined ? { sortOrder } : {}),
    ...(auto ? { managedDisplay: "auto" as const } : {}),
  };
  return { ...element, type: type as T["type"], properties };
};
