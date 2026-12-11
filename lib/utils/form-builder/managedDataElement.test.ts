import { describe, expect, it } from "vitest";
import { FormElement, FormElementTypes } from "@lib/types";
import {
  applyManagedDataSet,
  parseManagedDataElementType,
  toManagedDataElementType,
} from "./managedDataElement";

describe("managed data element types", () => {
  it("round-trips a reference", () => {
    const type = toManagedDataElementType("crm:provinces");
    expect(type).toBe("managedData:crm:provinces");
    expect(parseManagedDataElementType(type)).toEqual({ ref: "crm:provinces" });
  });

  it("round-trips a reference with a presentation", () => {
    const type = toManagedDataElementType("crm:provinces", { selection: "multiple", display: "list" });
    expect(type).toBe("managedData:crm:provinces#multiple.list");
    expect(parseManagedDataElementType(type)).toEqual({
      ref: "crm:provinces",
      presentation: { selection: "multiple", display: "list" },
    });
  });

  it("ignores a presentation it does not know", () => {
    expect(parseManagedDataElementType("managedData:crm:provinces#radio")).toEqual({
      ref: "crm:provinces",
    });
    expect(parseManagedDataElementType("managedData:crm:provinces#single.grid")).toEqual({
      ref: "crm:provinces",
    });
  });

  it("ignores other element types", () => {
    expect(parseManagedDataElementType("combobox")).toBeUndefined();
    expect(parseManagedDataElementType("managedData:")).toBeUndefined();
    expect(parseManagedDataElementType("managedData:#single.auto")).toBeUndefined();
    expect(parseManagedDataElementType(undefined)).toBeUndefined();
  });
});

const hint = { en: "Start typing", fr: "Commencez" };
// As the builder creates it: a combobox with its default help text.
const newCombobox = (): FormElement => ({
  id: 1,
  type: FormElementTypes.combobox,
  properties: {
    titleEn: "",
    titleFr: "",
    choices: [],
    descriptionEn: hint.en,
    descriptionFr: hint.fr,
    validation: { required: false },
  },
});

describe("applyManagedDataSet", () => {
  it("makes a searchable list fed by the data set by default", () => {
    const result = applyManagedDataSet(newCombobox(), "crm:provinces", { comboboxHint: hint });
    expect(result.type).toBe(FormElementTypes.combobox);
    expect(result.properties.managedChoices).toBe("crm:provinces");
    expect(result.properties.choices).toBeUndefined();
    expect(result.properties.descriptionEn).toBe(hint.en);
    expect(result.properties.managedDisplay).toBeUndefined();
  });

  it("keeps an automatic display, typed for the current size", () => {
    const result = applyManagedDataSet(newCombobox(), "crm:provinces", {
      presentation: { selection: "single", display: "auto" },
      count: 4,
      comboboxHint: hint,
    });
    expect(result.type).toBe(FormElementTypes.radio);
    expect(result.properties.managedDisplay).toBe("auto");
    // The searchable list's typing hint does not fit radio buttons.
    expect(result.properties.descriptionEn).toBe("");
  });

  it("uses the presentation and names given", () => {
    const result = applyManagedDataSet(newCombobox(), "crm:provinces", {
      presentation: { selection: "multiple", display: "list" },
      names: { en: "Provinces", fr: "Provinces FR" },
      comboboxHint: hint,
    });
    expect(result.type).toBe(FormElementTypes.checkbox);
    expect(result.properties.titleEn).toBe("Provinces");
    expect(result.properties.titleFr).toBe("Provinces FR");
    expect(result.properties.managedDisplay).toBeUndefined();
  });
});
