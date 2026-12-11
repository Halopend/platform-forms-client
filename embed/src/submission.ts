// Helpers for the read-only submission view (PreviewScreen with `submission`).
import { getLayoutFromGroups, getValuesWithMatchedIds, getVisibleGroupsBasedOnValuesRecursive } from "@gcforms/core";
import type { FormValues, GroupsType } from "@gcforms/types";
import { getManagedDataItems, toManagedDataRefs } from "@lib/managedData";
import type { FormProperties, PublicFormRecord } from "@lib/types";

type Values = Record<string, unknown>;
type Choice = { en?: string; fr?: string; value?: string };
type Element = { id?: unknown; type?: string; properties?: Record<string, unknown> };

const isObject = (value: unknown): value is Values =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * The pages a respondent went through, in order, laid out as one page: a submission is read as
 * a whole, and pages a branch skipped are left out rather than shown unanswered.
 */
export const visitedPages = (form: FormProperties, values: Values): FormProperties => {
  const groups = form.groups as GroupsType | undefined;
  if (!groups || Object.keys(groups).length === 0) return form;
  const record = { form } as PublicFormRecord;
  const visited = getVisibleGroupsBasedOnValuesRecursive(
    record,
    getValuesWithMatchedIds(form.elements, values as FormValues),
    "start"
  );
  const kept = Object.fromEntries(
    visited.filter((name) => groups[name]).map((name) => [name, groups[name]])
  ) as GroupsType;
  const rest = { ...form };
  delete rest.groups;
  delete rest.groupsLayout;
  return { ...rest, layout: getLayoutFromGroups(form, kept) };
};

/** A stored choice label, in the language the form is shown in. */
const relabel = (label: unknown, choices: Choice[], language: "en" | "fr"): unknown => {
  if (typeof label !== "string" || label === "") return label;
  const match = choices.find((choice) => choice.en === label || choice.fr === label);
  return match?.[language] || label;
};

const choicesOf = (element: Element): Choice[] | undefined => {
  const refs = toManagedDataRefs(element.properties?.managedChoices);
  if (refs.length > 0) return refs.flatMap((ref) => getManagedDataItems(ref) ?? []);
  const choices = element.properties?.choices;
  return Array.isArray(choices) ? (choices as Choice[]) : undefined;
};

const relabelAnswer = (
  element: Element,
  answer: unknown,
  language: "en" | "fr",
  managed?: unknown
): unknown => {
  if (element.type === "dynamicRow" && Array.isArray(answer)) {
    const subElements = (element.properties?.subElements as Element[] | undefined) ?? [];
    return answer.map((row) =>
      isObject(row)
        ? Object.fromEntries(
            Object.entries(row).map(([key, value]) => {
              const sub = subElements[Number(key)];
              return [key, sub ? relabelAnswer(sub, value, language) : value];
            })
          )
        : row
    );
  }
  const choices = choicesOf(element);
  if (!choices) return answer;
  // A managed data answer keeps its items' stable values: they find the item even after its
  // label (or the viewer's language) changed.
  if (isObject(managed) && managed.value !== undefined) {
    const items = choices.filter((choice) => choice.value !== undefined);
    const byValue = (value: unknown) =>
      items.find((item) => item.value === value)?.[language] || undefined;
    if (Array.isArray(managed.value)) {
      const labels = managed.value.map(byValue);
      if (labels.every(Boolean)) return labels;
    } else {
      const label = byValue(managed.value);
      if (label) return Array.isArray(answer) ? [label] : label;
    }
  }
  return Array.isArray(answer)
    ? answer.map((label) => relabel(label, choices, language))
    : relabel(answer, choices, language);
};

/**
 * Answers as the form shows them in `language`: each choice answer (kept as the label the
 * respondent saw, in their language) becomes the matching label in the viewer's language.
 */
export const answersIn = (form: FormProperties, answers: Values, language: "en" | "fr"): Values => {
  const managedValues = isObject(answers.managedDataValues) ? answers.managedDataValues : {};
  const out: Values = { ...answers };
  for (const element of (form.elements ?? []) as unknown as Element[]) {
    const id = String(element.id);
    if (!(id in answers)) continue;
    out[id] = relabelAnswer(element, answers[id], language, managedValues[id]);
  }
  return out;
};

/** The labels stored for one question, wherever its answers sit. */
const storedLabels = (answer: unknown): string[] =>
  (Array.isArray(answer) ? answer : [answer]).filter(
    (label): label is string => typeof label === "string" && label !== ""
  );

/** One question, with plain choices in place of lists that failed to load. */
const withStoredChoices = (element: Element, labels: string[], failed: ReadonlySet<string>): Element => {
  const refs = toManagedDataRefs(element.properties?.managedChoices);
  if (!refs.some((ref) => failed.has(ref))) return element;
  // Lists that did load keep their options; any stored answer none of them has is added.
  const loaded = refs
    .filter((ref) => !failed.has(ref))
    .flatMap((ref) => getManagedDataItems(ref) ?? [])
    .map((item) => ({ en: item.en, fr: item.fr || item.en }));
  const known = (label: string) => loaded.some((choice) => choice.en === label || choice.fr === label);
  const stored = [...new Set(labels)].filter((label) => !known(label)).map((label) => ({ en: label, fr: label }));
  const properties: Record<string, unknown> = { ...element.properties, choices: [...loaded, ...stored] };
  delete properties.managedChoices;
  delete properties.managedDisplay;
  return { ...element, properties };
};

/**
 * A question whose list could not be loaded (no source, an error, no read access) still shows
 * its answer: the stored answers join the options of any list that did load, so they are drawn
 * selected. Questions inside repeating sets too.
 */
export const withStoredOptions = (
  form: FormProperties,
  answers: Values,
  failed: ReadonlySet<string>
): FormProperties => {
  if (failed.size === 0) return form;
  const elements = ((form.elements ?? []) as unknown as Element[]).map((element) => {
    const answer = answers[String(element.id)];
    if (element.type === "dynamicRow") {
      const subElements = (element.properties?.subElements as Element[] | undefined) ?? [];
      const rows = (Array.isArray(answer) ? answer : []).filter(isObject);
      const updated = subElements.map((sub, index) =>
        withStoredChoices(sub, rows.flatMap((row) => storedLabels(row[String(index)])), failed)
      );
      if (updated.every((sub, index) => sub === subElements[index])) return element;
      return { ...element, properties: { ...element.properties, subElements: updated } };
    }
    return withStoredChoices(element, storedLabels(answer), failed);
  });
  return { ...form, elements: elements as unknown as FormProperties["elements"] };
};
