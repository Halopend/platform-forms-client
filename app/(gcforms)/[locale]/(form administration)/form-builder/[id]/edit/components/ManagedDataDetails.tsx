import { useEffect, useState } from "react";
import { Trans } from "react-i18next";
import { Tooltip } from "@formBuilder/components/shared/Tooltip";
import { FormElement } from "@root/lib/types";
import { useTranslation } from "@root/i18n/client";
import {
  getManagedDataFailure,
  listManagedDataSets,
  toManagedDataRefs,
} from "@lib/managedData";
import {
  managedDataOptionCount,
  managedDataPresentationOf,
  setManagedDataPresentation,
} from "@lib/managedData";
import { useManagedData } from "@lib/managedData/useManagedData";
import { useTemplateStore } from "@lib/store/useTemplateStore";
import {
  ManagedDataPresentationFields,
  type ManagedDataPresentationValue,
} from "@formBuilder/components/shared/ManagedDataPresentationFields";

export const ManagedDataDetails = ({ item }: { item: FormElement }) => {
  const { t, i18n } = useTranslation("form-builder");
  const lang = i18n.language === "fr" ? "fr" : "en";
  const refs = toManagedDataRefs(item.properties.managedChoices);
  const [names, setNames] = useState<Record<string, string>>({});
  const { ready } = useManagedData([item]);
  const { updateField, propertyPath, setChangeKey } = useTemplateStore((s) => ({
    updateField: s.updateField,
    propertyPath: s.propertyPath,
    setChangeKey: s.setChangeKey,
  }));
  const count = ready ? managedDataOptionCount(item) : undefined;

  // Switches the question between dropdown, radio buttons, checkboxes and searchable list.
  const changePresentation = async (presentation: ManagedDataPresentationValue) => {
    // The searchable list's default help text in both languages, read without falling back to
    // another language: the language not being edited is often not loaded yet.
    await i18n.loadLanguages(["en", "fr"]).catch(() => undefined);
    const hint = (lang: "en" | "fr") => {
      const text = i18n.getResource(lang, "form-builder", "defaultElementDescription.combobox");
      return typeof text === "string" ? text : undefined;
    };
    const en = hint("en");
    const fr = hint("fr");
    const next = setManagedDataPresentation(
      item,
      presentation,
      count,
      en !== undefined && fr !== undefined ? { en, fr } : undefined
    );
    // propertyPath also finds questions inside a repeating set.
    const propertiesPath = propertyPath(item.id, "managedChoices").replace(/\.managedChoices$/, "");
    updateField(propertiesPath, next.properties);
    if (next.type !== item.type) {
      updateField(propertiesPath.replace(/\.properties$/, ".type"), next.type);
    }
    // Panels only redraw (and receive the updated question) on a change key, as other edits do.
    setChangeKey(String(new Date().getTime()));
  };

  useEffect(() => {
    let current = true;
    void listManagedDataSets().then(
      (sets) => current && setNames(Object.fromEntries(sets.map((set) => [set.ref, set[lang]])))
    );
    return () => {
      current = false;
    };
  }, [lang]);

  return (
    <div data-testid={`managedChoices-${item.id}`} className="mt-5 text-sm">
      <div className="flex items-center">
        <strong>{t("managedList.prefix")}</strong>
        <Tooltip.Info side="top" triggerClassName="ml-1">
          <strong>{t("tooltips.departmentElement.title")}</strong>
          <Trans
            ns="form-builder"
            i18nKey="tooltips.departmentElement.body"
            defaults="<a></a> <p></p>"
            components={{ a: <a />, p: <p /> }}
          />
        </Tooltip.Info>
      </div>
      <ul className="mb-4">
        {refs.map((ref) => {
          const failure = getManagedDataFailure(ref);
          return (
            <li key={ref}>
              {names[ref] ?? ref}
              {failure && (
                <span role="alert" className="block text-red-700">
                  {t("managedList.unavailable")}
                </span>
              )}
            </li>
          );
        })}
      </ul>
      <ManagedDataPresentationFields
        idPrefix={`managed-data-${item.id}`}
        value={managedDataPresentationOf(item)}
        count={count}
        onChange={(presentation) => void changePresentation(presentation)}
        columns={1}
      />
    </div>
  );
};
