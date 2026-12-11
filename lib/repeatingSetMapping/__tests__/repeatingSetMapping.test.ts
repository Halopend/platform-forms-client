import { describe, expect, it } from "vitest";
import {
  getRepeatingSetTargets,
  repeatingSetTargetName,
  setRepeatingSetTargets,
} from "@lib/repeatingSetMapping";

describe("repeating set targets", () => {
  it("keeps well-formed, distinct targets with a name", () => {
    setRepeatingSetTargets([
      { ref: "dataverse:projectExamples", en: "Project examples", fr: "Exemples de projets" },
      { ref: "dataverse:projectExamples", en: "Again", fr: "" },
      { ref: "no-source", en: "Bad ref", fr: "" },
      { ref: "Dataverse:x", en: "Uppercase source", fr: "" },
      { ref: "dataverse:unnamed", en: " ", fr: "" },
      { ref: `dataverse:${"k".repeat(191)}`, en: "Too long", fr: "" },
    ]);
    expect(getRepeatingSetTargets().map((target) => target.ref)).toEqual(["dataverse:projectExamples"]);
  });

  it("clears with nothing", () => {
    setRepeatingSetTargets(undefined);
    expect(getRepeatingSetTargets()).toEqual([]);
  });

  it("names a target in the language asked for, falling back to English", () => {
    const target = { ref: "dataverse:p", en: "Projects", fr: "" };
    expect(repeatingSetTargetName(target, "fr")).toBe("Projects");
    expect(repeatingSetTargetName({ ...target, fr: "Projets" }, "fr")).toBe("Projets");
  });
});
