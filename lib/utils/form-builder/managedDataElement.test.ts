import { describe, expect, it } from "vitest";
import { FormElement, FormElementTypes } from "@lib/types";
import {
  applyManagedDataSet,
  managedDataRefFromElementType,
  toManagedDataElementType,
} from "./managedDataElement";

describe("managed data element types", () => {
  it("round-trips a reference", () => {
    const type = toManagedDataElementType("crm:provinces");
    expect(type).toBe("managedData:crm:provinces");
    expect(managedDataRefFromElementType(type)).toBe("crm:provinces");
  });

  it("ignores other element types", () => {
    expect(managedDataRefFromElementType("combobox")).toBeUndefined();
    expect(managedDataRefFromElementType("managedData:")).toBeUndefined();
    expect(managedDataRefFromElementType(undefined)).toBeUndefined();
  });
});

const element = (properties: Partial<FormElement["properties"]> = {}): FormElement => ({
  id: 1,
  type: FormElementTypes.textField,
  properties: { titleEn: "", titleFr: "", choices: [], ...properties },
});

describe("applyManagedDataSet", () => {
  it("makes a combobox fed by the data set", () => {
    const item = applyManagedDataSet(
      element({ choices: [{ en: "x", fr: "x" }] }),
      "crm:provinces",
      { en: "Province", fr: "Province (fr)" }
    );
    expect(item.type).toBe(FormElementTypes.combobox);
    expect(item.properties.managedChoices).toBe("crm:provinces");
    expect(item.properties.choices).toEqual([]);
    expect(item.properties.titleEn).toBe("Province");
    expect(item.properties.titleFr).toBe("Province (fr)");
  });

  it("keeps the question text when no names are given", () => {
    const item = applyManagedDataSet(
      element({ titleEn: "Mine" }),
      "crm:provinces"
    );
    expect(item.properties.titleEn).toBe("Mine");
  });
});
