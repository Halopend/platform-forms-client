import { afterEach, describe, expect, it } from "vitest";
import {
  clearManagedDataCache,
  collectManagedDataRefs,
  createHttpManagedDataSource,
  createStaticManagedDataSource,
  formatManagedDataRef,
  getManagedChoices,
  getManagedDataFailure,
  getManagedDataItems,
  getManagedDataVersion,
  listManagedDataSets,
  loadManagedData,
  parseManagedDataRef,
  registerManagedDataSource,
  resolveManagedData,
  toManagedDataRefs,
  unregisterManagedDataSource,
} from "..";

const provinces = [
  { value: "ON", en: "Ontario", fr: "Ontario" },
  { value: "QC", en: "Quebec", fr: "Québec" },
];

afterEach(() => {
  unregisterManagedDataSource("crm");
  unregisterManagedDataSource("api");
  clearManagedDataCache();
});

describe("references", () => {
  it("treats a bare key as the built-in source", () => {
    expect(parseManagedDataRef("departments")).toEqual({ sourceId: "gcforms", key: "departments" });
    expect(parseManagedDataRef("crm:provinces")).toEqual({ sourceId: "crm", key: "provinces" });
    expect(formatManagedDataRef({ sourceId: "gcforms", key: "departments" })).toBe("departments");
    expect(formatManagedDataRef({ sourceId: "crm", key: "provinces" })).toBe("crm:provinces");
  });

  it("normalises managedChoices and collects references from sub-elements", () => {
    expect(toManagedDataRefs("departments")).toEqual(["departments"]);
    expect(toManagedDataRefs(["a", "", 3, "crm:b"])).toEqual(["a", "crm:b"]);
    expect(toManagedDataRefs(undefined)).toEqual([]);
    expect(
      collectManagedDataRefs([
        { properties: { managedChoices: "departments" } },
        {
          properties: {
            subElements: [{ properties: { managedChoices: ["crm:provinces", "departments"] } }],
          },
        },
      ])
    ).toEqual(["departments", "crm:provinces"]);
  });
});

describe("built-in source", () => {
  it("serves the original lists synchronously", () => {
    const departments = getManagedChoices("departments");
    expect(departments?.length).toBeGreaterThan(10);
    expect(departments?.[0]).toEqual({ en: expect.any(String), fr: expect.any(String) });
  });

  it("reports an unknown key as a failure", () => {
    expect(getManagedChoices("unknown")).toBeUndefined();
    expect(getManagedDataFailure("unknown")).toMatch(/Unknown managed data set/);
  });
});

describe("registered sources", () => {
  it("serves a static source synchronously, with stable values", () => {
    registerManagedDataSource(
      createStaticManagedDataSource({ id: "crm", en: "CRM", fr: "GRC" }, [
        { key: "provinces", en: "Provinces", fr: "Provinces", items: provinces },
      ])
    );
    expect(getManagedChoices("crm:provinces")).toEqual([
      { en: "Ontario", fr: "Ontario" },
      { en: "Quebec", fr: "Québec" },
    ]);
    expect(getManagedDataItems("crm:provinces")?.[1].value).toBe("QC");
  });

  it("loads an asynchronous source and signals when it arrives", async () => {
    const fetch = async (url: string | URL | Request) =>
      new Response(
        JSON.stringify(
          String(url).endsWith("/provinces")
            ? provinces
            : [{ key: "provinces", en: "Provinces", fr: "Provinces" }]
        )
      );
    registerManagedDataSource(
      createHttpManagedDataSource({
        id: "api",
        en: "API",
        fr: "API",
        baseUrl: "https://example.test/lists/",
        fetch: fetch as typeof globalThis.fetch,
      })
    );

    const before = getManagedDataVersion();
    expect(getManagedChoices("api:provinces")).toBeUndefined();
    expect(await loadManagedData(["api:provinces"])).toEqual([]);
    expect(getManagedDataVersion()).toBeGreaterThan(before);
    expect(getManagedChoices("api:provinces")).toHaveLength(2);

    const sets = await listManagedDataSets();
    expect(sets.map((set) => set.ref)).toEqual(
      expect.arrayContaining(["departments", "api:provinces"])
    );
  });

  it("reports failures without throwing", async () => {
    registerManagedDataSource({
      id: "crm",
      en: "CRM",
      fr: "GRC",
      listDataSets: async () => {
        throw new Error("offline");
      },
      load: async () => {
        throw new Error("Missing read privilege");
      },
    });
    expect(await loadManagedData(["crm:provinces", "nosource:x"])).toEqual([
      { ref: "crm:provinces", error: "Missing read privilege" },
      { ref: "nosource:x", error: 'No managed data source "nosource"' },
    ]);
    // A failing source is left out of the list instead of hiding every other source.
    expect((await listManagedDataSets()).some((set) => set.ref === "departments")).toBe(true);
  });

  it("drops cached data when a source is replaced", () => {
    const register = (en: string) =>
      registerManagedDataSource(
        createStaticManagedDataSource({ id: "crm", en: "CRM", fr: "GRC" }, [
          { key: "x", en: "X", fr: "X", items: [{ en, fr: en }] },
        ])
      );
    register("first");
    expect(getManagedChoices("crm:x")?.[0].en).toBe("first");
    register("second");
    expect(getManagedChoices("crm:x")?.[0].en).toBe("second");
  });

  it("rejects an invalid source id", () => {
    expect(() =>
      registerManagedDataSource(createStaticManagedDataSource({ id: "Bad id", en: "", fr: "" }, []))
    ).toThrow(/Invalid managed data source id/);
  });
});

describe("resolveManagedData", () => {
  it("replaces references with options and keeps stable values", async () => {
    registerManagedDataSource(
      createStaticManagedDataSource({ id: "crm", en: "CRM", fr: "GRC" }, [
        { key: "provinces", en: "Provinces", fr: "Provinces", items: provinces },
      ])
    );
    const form = {
      elements: [
        { id: 1, properties: { titleEn: "Province", managedChoices: ["crm:provinces"] } },
        { id: 2, properties: { titleEn: "Name" } },
      ],
    };
    const resolved = await resolveManagedData(form);
    expect(resolved.elements[0].properties).toEqual({
      titleEn: "Province",
      choices: [
        { en: "Ontario", fr: "Ontario" },
        { en: "Quebec", fr: "Québec" },
      ],
      managedChoiceValues: ["ON", "QC"],
      managedChoicesResolved: ["crm:provinces"],
    });
    expect(resolved.elements[1]).toEqual(form.elements[1]);
    // The original is untouched.
    expect(form.elements[0].properties.managedChoices).toEqual(["crm:provinces"]);
  });

  it("refuses to resolve when a data set cannot be loaded", async () => {
    await expect(
      resolveManagedData({ elements: [{ properties: { managedChoices: "nosource:x" } }] })
    ).rejects.toThrow(/nosource:x/);
  });
});
