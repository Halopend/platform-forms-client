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
import { useManagedData } from "@lib/managedData/useManagedData";

export const ManagedDataDetails = ({ item }: { item: FormElement }) => {
  const { t, i18n } = useTranslation("form-builder");
  const lang = i18n.language === "fr" ? "fr" : "en";
  const refs = toManagedDataRefs(item.properties.managedChoices);
  const [names, setNames] = useState<Record<string, string>>({});
  useManagedData([item]);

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
      <ul>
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
    </div>
  );
};
