import { afterEach, describe, expect, it } from "vitest";
import type { FormElement } from "@gcforms/types";
import {
  chooseManagedDataQuestionType,
  clearManagedDataCache,
  DROPDOWN_MAX,
  FULL_LIST_MAX,
  loadManagedData,
  managedDataOptionCount,
  managedDataPresentationOf,
  registerManagedDataSource,
  setManagedDataPresentation,
  unregisterManagedDataSource,
  withManagedDisplay,
} from "..";

const items = (count: number) =>
  Array.from({ length: count }, (_, index) => ({
    value: String(index),
    en: `Item ${index}`,
    fr: `Élément ${index}`,
  }));

const register = (sizes: Record<string, number>) =>
  registerManagedDataSource({
    id: "crm",
    en: "CRM",
    fr: "CRM",
    listDataSets: () => Object.keys(sizes).map((key) => ({ key, en: key, fr: key })),
    // Asynchronous, like Dataverse: nothing is available before loadManagedData settles.
    load: async (key) => items(sizes[key]),
  });

afterEach(() => {
  unregisterManagedDataSource("crm");
  clearManagedDataCache();
});

const question = (
  type: string,
  properties: Partial<FormElement["properties"]> = {}
): FormElement =>
  ({
    id: 1,
    type,
    properties: {
      titleEn: "Sector",
      titleFr: "Secteur",
      managedChoices: "crm:sectors",
      validation: { required: true },
      ...properties,
    },
  }) as FormElement;

describe("chooseManagedDataQuestionType", () => {
  const type = (...args: Parameters<typeof chooseManagedDataQuestionType>) =>
    chooseManagedDataQuestionType(...args).type;

  it("decides from the list size when display is automatic", () => {
    expect(type(0)).toBe("radio");
    expect(type(FULL_LIST_MAX)).toBe("radio");
    expect(type(FULL_LIST_MAX + 1)).toBe("dropdown");
    expect(type(DROPDOWN_MAX)).toBe("dropdown");
    expect(type(DROPDOWN_MAX + 1)).toBe("combobox");
  });

  it("uses a searchable list while the size is unknown", () => {
    expect(type(undefined)).toBe("combobox");
  });

  it("follows an explicit display whatever the size", () => {
    expect(type(345, "single", "list")).toBe("radio");
    expect(type(3, "single", "dropdown")).toBe("dropdown");
    expect(type(3, "single", "search")).toBe("combobox");
  });

  it("shows several answers as a full list, and says when that was not what was asked", () => {
    expect(chooseManagedDataQuestionType(345, "multiple")).toEqual({ type: "checkbox", fallback: false });
    expect(chooseManagedDataQuestionType(3, "multiple", "list").fallback).toBe(false);
    expect(chooseManagedDataQuestionType(3, "multiple", "search")).toEqual({
      type: "checkbox",
      fallback: true,
    });
  });
});

describe("managedDataPresentationOf", () => {
  it("reads the presentation back from the question", () => {
    expect(managedDataPresentationOf(question("checkbox"))).toEqual({ selection: "multiple", display: "list" });
    expect(managedDataPresentationOf(question("radio"))).toEqual({ selection: "single", display: "list" });
    expect(managedDataPresentationOf(question("dropdown"))).toEqual({ selection: "single", display: "dropdown" });
    expect(managedDataPresentationOf(question("combobox"))).toEqual({ selection: "single", display: "search" });
    expect(managedDataPresentationOf(question("dropdown", { managedDisplay: "auto" }))).toEqual({
      selection: "single",
      display: "auto",
    });
  });
});

describe("withManagedDisplay", () => {
  it("re-types an automatic question from the loaded list size", async () => {
    register({ sectors: DROPDOWN_MAX + 5 });
    const auto = question("radio", { managedDisplay: "auto" });
    // Not loaded yet: drawn as stored.
    expect(withManagedDisplay(auto)).toBe(auto);
    await loadManagedData(["crm:sectors"]);
    expect(managedDataOptionCount(auto)).toBe(DROPDOWN_MAX + 5);
    expect(withManagedDisplay(auto).type).toBe("combobox");
  });

  it("counts every data set of the question", async () => {
    register({ a: 4, b: 4 });
    await loadManagedData(["crm:a", "crm:b"]);
    const auto = question("radio", { managedDisplay: "auto", managedChoices: ["crm:a", "crm:b"] });
    expect(withManagedDisplay(auto).type).toBe("dropdown");
  });

  it("counts the filled-in options of a resolved copy", () => {
    const resolved = question("combobox", {
      managedDisplay: "auto",
      managedChoices: undefined,
      choices: items(3).map(({ en, fr }) => ({ en, fr })),
    }) as FormElement & { properties: { managedChoicesResolved?: string[] } };
    resolved.properties.managedChoicesResolved = ["crm:sectors"];
    expect(withManagedDisplay(resolved).type).toBe("radio");
  });

  it("draws a grown automatic list as a strict searchable list", async () => {
    register({ sectors: 40 });
    await loadManagedData(["crm:sectors"]);
    const shown = withManagedDisplay(question("radio", { managedDisplay: "auto" }));
    expect(shown.type).toBe("combobox");
    expect(shown.properties.strictValue).toBe(true);
  });

  it("leaves chosen displays and other questions alone", async () => {
    register({ sectors: 3 });
    await loadManagedData(["crm:sectors"]);
    const chosen = question("combobox");
    expect(withManagedDisplay(chosen)).toBe(chosen);
    const several = question("checkbox", { managedDisplay: "auto" });
    expect(withManagedDisplay(several)).toBe(several);
  });
});

describe("setManagedDataPresentation", () => {
  const hint = { en: "Start typing", fr: "Commencez" };

  it("drops the question's own choices: the schema allows managed data or choices", () => {
    const from = question("radio", { choices: [] });
    const to = setManagedDataPresentation(from, { selection: "single", display: "list" }, 10);
    expect(to.properties.choices).toBeUndefined();
    expect(to.properties.managedChoices).toBe("crm:sectors");
  });

  it("makes a new searchable list strict, keeping an explicit choice", () => {
    const to = setManagedDataPresentation(question("radio"), { selection: "single", display: "search" }, 10);
    expect(to.properties.strictValue).toBe(true);
    const loose = question("combobox", { strictValue: false });
    expect(setManagedDataPresentation(loose, { selection: "single", display: "search" }, 10).properties.strictValue).toBe(false);
  });

  it("switches a searchable list to checkboxes, dropping what checkboxes do not have", () => {
    const from = question("combobox", {
      strictValue: true,
      descriptionEn: hint.en,
      descriptionFr: hint.fr,
    });
    const to = setManagedDataPresentation(from, { selection: "multiple", display: "list" }, 10, hint);
    expect(to.type).toBe("checkbox");
    expect(to.properties.strictValue).toBeUndefined();
    expect(to.properties.descriptionEn).toBe("");
    expect(to.properties.managedChoices).toBe("crm:sectors");
    expect(to.properties.validation).toEqual({ required: true });
  });

  it("drops 'require every option' when leaving checkboxes", () => {
    const from = question("checkbox", { validation: { required: true, all: true } });
    const to = setManagedDataPresentation(from, { selection: "single", display: "dropdown" }, 10);
    expect(to.type).toBe("dropdown");
    expect(to.properties.validation).toEqual({ required: true });
  });

  it("keeps the author's own help text, and adds the hint to an empty searchable list", () => {
    const own = question("radio", { descriptionEn: "Pick the main sector", descriptionFr: "Choisir" });
    expect(
      setManagedDataPresentation(own, { selection: "single", display: "search" }, 10, hint).properties
        .descriptionEn
    ).toBe("Pick the main sector");
    const empty = question("radio");
    expect(
      setManagedDataPresentation(empty, { selection: "single", display: "search" }, 10, hint).properties
        .descriptionFr
    ).toBe(hint.fr);
  });

  it("stores an automatic display and keeps a dropdown's sort order", () => {
    const from = question("dropdown", { sortOrder: "ascending" } as Partial<FormElement["properties"]>);
    const auto = setManagedDataPresentation(from, { selection: "single", display: "auto" }, 12);
    expect(auto.type).toBe("dropdown");
    expect(auto.properties.managedDisplay).toBe("auto");
    expect(auto.properties.sortOrder).toBe("ascending");
    const fixed = setManagedDataPresentation(auto, { selection: "single", display: "list" }, 12);
    expect(fixed.type).toBe("radio");
    expect(fixed.properties.managedDisplay).toBeUndefined();
    expect(fixed.properties.sortOrder).toBeUndefined();
  });
});
