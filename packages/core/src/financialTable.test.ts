import { describe, expect, it } from "vitest";
import { FormElementTypes, type FormElement } from "@gcforms/types";
import { isFieldResponseValid } from "./validation/validation";
import { valueMatchesType } from "./validation/valueMatchesType";
import { getAnswerAsString } from "./responses/toString";

const table = (required = false): FormElement => ({
  id: 1,
  type: FormElementTypes.financialTable,
  properties: {
    titleEn: "Budget",
    titleFr: "Budget",
    validation: { required },
    financialTable: {
      columns: [
        { key: "item", titleEn: "Item", titleFr: "Poste", kind: "text", required: true },
        { key: "amount", titleEn: "Amount", titleFr: "Montant", kind: "amount", currency: "CAD", total: true },
      ],
    },
  },
});

// This version of core returns translated messages: a stand-in translation returns the key.
const t = (key: string) => key;

describe("financial table", () => {
  it("validates through @gcforms/finance", () => {
    expect(isFieldResponseValid([{ item: "Rent", amount: 1200 }], table(true), t)).toBeNull();
    expect(isFieldResponseValid([{ item: "", amount: null }], table(true), t)).toBe("input-validation.required");
    expect(isFieldResponseValid([{ item: "", amount: 5 }], table(), t)).toBe("input-validation.required");
    expect(isFieldResponseValid([{ item: "Rent", amount: 1.005 }], table(), t)).toBe("input-validation.number");
  });

  it("accepts only answers in the table's shape", () => {
    expect(valueMatchesType([{ item: "Rent", amount: 1200 }], FormElementTypes.financialTable, table(), t)).toBeUndefined();
    expect(valueMatchesType([{ item: "Rent", amount: "1200" }], FormElementTypes.financialTable, table(), t)).toEqual(
      expect.objectContaining({ error: "input-validation.mismatched-type" })
    );
    expect(valueMatchesType("Rent", FormElementTypes.financialTable, table(), t)).toBeDefined();
  });

  it("turns the answer into text for downloads", () => {
    expect(getAnswerAsString(table(), [{ item: "Rent", amount: 1200 }])).toBe(
      "Item: Rent; Amount: $1,200.00\nTotal, Amount: $1,200.00"
    );
  });
});
