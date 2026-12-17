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

describe("financial table", () => {
  it("validates through @gcforms/finance", () => {
    expect(isFieldResponseValid([{ item: "Rent", amount: 1200 }], table(true))).toBeNull();
    expect(isFieldResponseValid([{ item: "", amount: null }], table(true))).toEqual({ code: "required" });
    expect(isFieldResponseValid([{ item: "", amount: 5 }], table())).toEqual({ code: "required" });
  });

  it("accepts only answers in the table's shape", () => {
    expect(valueMatchesType([{ item: "Rent", amount: 1200 }], FormElementTypes.financialTable, table())).toBeUndefined();
    expect(valueMatchesType([{ item: "Rent", amount: "1200" }], FormElementTypes.financialTable, table())).toEqual(
      expect.objectContaining({ error: { code: "mismatched-type" } })
    );
    expect(valueMatchesType("Rent", FormElementTypes.financialTable, table())).toBeDefined();
  });

  it("turns the answer into text for downloads", () => {
    expect(getAnswerAsString(table(), [{ item: "Rent", amount: 1200 }])).toBe(
      "Item: Rent; Amount: $1,200.00\nTotal, Amount: $1,200.00"
    );
  });
});
