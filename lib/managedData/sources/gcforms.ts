import { organizations } from "../organizations";
import { createStaticManagedDataSource } from "./static";
import { DEFAULT_SOURCE_ID } from "../registry";

const toItems = (choices: { en: string; fr: string }[]) =>
  choices.map(({ en, fr }) => ({ en, fr }));

/** The lists GC Forms has always shipped, under their original (unprefixed) keys. */
export const gcformsManagedDataSource = createStaticManagedDataSource(
  { id: DEFAULT_SOURCE_ID, en: "GC Forms", fr: "Formulaires GC" },
  [
    {
      key: "departments",
      en: "GC organizations",
      fr: "Liste d’organisations du GC",
      items: toItems(organizations.filters.departments(organizations.values)),
    },
    {
      key: "crownCorporations",
      en: "Crown corporations",
      fr: "Sociétés d'État",
      items: toItems(organizations.filters.crownCorporations(organizations.values)),
    },
    {
      key: "provincialTerritorial",
      en: "Provinces and territories",
      fr: "Provinces et territoires",
      items: toItems(organizations.filters.provincialTerritorial(organizations.values)),
    },
  ]
);
