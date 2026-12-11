import { describe, expect, it } from "vitest";
import { FormElement, FormElementTypes } from "@lib/types";
import {
  applyManagedDataSet,
  chooseManagedDataQuestionType,
  DROPDOWN_MAX,
  FULL_LIST_MAX,
  parseManagedDataElementType,
  toManagedDataElementType,
} from "./managedDataElement";

describe("managed data element types", () => {
  it("round-trips a reference", () => {
    const type = toManagedDataElementType("crm:provinces");
    expect(type).toBe("managedData:crm:provinces");
    expect(parseManagedDataElementType(type)).toEqual({ ref: "crm:provinces" });
  });

  it("round-trips a reference with a question type", () => {
    const type = toManagedDataElementType("crm:provinces", FormElementTypes.radio);
    expect(type).toBe("managedData:crm:provinces#radio");
    expect(parseManagedDataElementType(type)).toEqual({
      ref: "crm:provinces",
      questionType: FormElementTypes.radio,
    });
  });

  it("ignores a question type that cannot take a data set", () => {
    expect(parseManagedDataElementType("managedData:crm:provinces#textField")).toEqual({
      ref: "crm:provinces",
    });
  });

  it("ignores other element types", () => {
    expect(parseManagedDataElementType("combobox")).toBeUndefined();
    expect(parseManagedDataElementType("managedData:")).toBeUndefined();
    expect(parseManagedDataElementType("managedData:#radio")).toBeUndefined();
    expect(parseManagedDataElementType(undefined)).toBeUndefined();
  });
});

describe("chooseManagedDataQuestionType", () => {
  const type = (...args: Parameters<typeof chooseManagedDataQuestionType>) =>
    chooseManagedDataQuestionType(...args).type;

  it("decides from the list size when display is automatic", () => {
    expect(type(FULL_LIST_MAX)).toBe(FormElementTypes.radio);
    expect(type(FULL_LIST_MAX + 1)).toBe(FormElementTypes.dropdown);
    expect(type(DROPDOWN_MAX)).toBe(FormElementTypes.dropdown);
    expect(type(DROPDOWN_MAX + 1)).toBe(FormElementTypes.combobox);
  });

  it("uses a searchable list while the size is unknown", () => {
    expect(type(undefined)).toBe(FormElementTypes.combobox);
  });

  it("follows an explicit display whatever the size", () => {
    expect(type(345, "single", "list")).toBe(FormElementTypes.radio);
    expect(type(3, "single", "dropdown")).toBe(FormElementTypes.dropdown);
    expect(type(3, "single", "search")).toBe(FormElementTypes.combobox);
  });

  it("shows several answers as a full list, and says when that was not what was asked", () => {
    expect(chooseManagedDataQuestionType(345, "multiple")).toEqual({
      type: FormElementTypes.checkbox,
      fallback: false,
    });
    expect(chooseManagedDataQuestionType(3, "multiple", "list").fallback).toBe(false);
    expect(chooseManagedDataQuestionType(3, "multiple", "search")).toEqual({
      type: FormElementTypes.checkbox,
      fallback: true,
    });
  });
});

const element = (properties: Partial<FormElement["properties"]> = {}): FormElement => ({
  id: 1,
  type: FormElementTypes.combobox,
  properties: { titleEn: "", titleFr: "", choices: [], ...properties },
});

describe("applyManagedDataSet", () => {
  it("makes a searchable list fed by the data set by default", () => {
    const result = applyManagedDataSet(element(), "crm:provinces");
    expect(result.type).toBe(FormElementTypes.combobox);
    expect(result.properties.managedChoices).toBe("crm:provinces");
    expect(result.properties.choices).toEqual([]);
  });

  it("uses the question type and names given", () => {
    const result = applyManagedDataSet(
      element({ descriptionEn: "Start typing", descriptionFr: "Commencez" }),
      "crm:provinces",
      { questionType: FormElementTypes.checkbox, names: { en: "Provinces", fr: "Provinces FR" } }
    );
    expect(result.type).toBe(FormElementTypes.checkbox);
    expect(result.properties.titleEn).toBe("Provinces");
    expect(result.properties.titleFr).toBe("Provinces FR");
    // The searchable list's typing hint does not fit a list of checkboxes.
    expect(result.properties.descriptionEn).toBeUndefined();
    expect(result.properties.descriptionFr).toBeUndefined();
  });

  it("keeps the searchable list's help text", () => {
    const result = applyManagedDataSet(element({ descriptionEn: "Start typing" }), "crm:provinces");
    expect(result.properties.descriptionEn).toBe("Start typing");
  });
});
