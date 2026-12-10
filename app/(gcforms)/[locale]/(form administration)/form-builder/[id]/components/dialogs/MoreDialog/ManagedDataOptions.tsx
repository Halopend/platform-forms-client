import { useEffect, useState } from "react";
import { FormElement, FormElementTypes } from "@lib/types";
import { useTranslation } from "@root/i18n/client";
import { listManagedDataSets, toManagedDataRefs } from "@lib/managedData";

type DataSetOption = Awaited<ReturnType<typeof listManagedDataSets>>[number];

/** Lets the author pick, from every registered data source, the data sets a list draws on. */
export const ManagedDataOptions = ({
  item,
  setItem,
}: {
  item: FormElement;
  setItem: (item: FormElement) => void;
}) => {
  const { t, i18n } = useTranslation("form-builder");
  const lang = i18n.language === "fr" ? "fr" : "en";
  const [dataSets, setDataSets] = useState<DataSetOption[] | undefined>();
  const selected = toManagedDataRefs(item.properties.managedChoices);

  useEffect(() => {
    let current = true;
    void listManagedDataSets().then((sets) => current && setDataSets(sets));
    return () => {
      current = false;
    };
  }, []);

  if (item.type !== FormElementTypes.combobox) {
    return null;
  }

  // The template schema allows either own options or managed data, not both. Options the
  // author wrote may be used by branching rules, so they are never discarded here: they have to
  // be cleared in the editor first.
  const hasOwnOptions = (item.properties.choices ?? []).some((choice) => choice.en || choice.fr);
  const locked = hasOwnOptions && selected.length === 0;

  const toggle = (ref: string, checked: boolean) => {
    const next = checked ? [...selected, ref] : selected.filter((choice) => choice !== ref);
    const { managedChoices: _managed, choices: _choices, ...properties } = item.properties;
    setItem({
      ...item,
      // With no data set left the element goes back to (empty) options of its own.
      properties:
        next.length > 0 ? { ...properties, managedChoices: next } : { ...properties, choices: [] },
    });
  };

  // A reference whose source is not registered here is kept, and shown, rather than dropped.
  const unknown = selected.filter((ref) => !dataSets?.some((set) => set.ref === ref));

  return (
    <section className="mb-4">
      <div className="mb-2">
        <h3>{t("managedList.managedListOptions")}</h3>
        <p className="text-sm">{t("managedList.managedListDescription")}</p>
      </div>

      {locked && <p className="text-sm">{t("managedList.clearOptionsFirst")}</p>}
      {!dataSets && <p className="text-sm">{t("managedList.loading")}</p>}
      {dataSets?.length === 0 && <p className="text-sm">{t("managedList.none")}</p>}

      {[...(dataSets ?? []), ...unknown.map((ref) => ({ ref, en: ref, fr: ref }))].map((set) => {
        const id = `md-options-${item.id}-${set.ref.replace(/[^A-Za-z0-9_-]/g, "_")}`;
        return (
          <div className="gc-input-checkbox" key={set.ref}>
            <input
              className="gc-input-checkbox__input"
              id={id}
              type="checkbox"
              checked={selected.includes(set.ref)}
              disabled={locked}
              value={set.ref}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => toggle(set.ref, e.target.checked)}
            />
            <label className="gc-checkbox-label" htmlFor={id}>
              <span className="checkbox-label-text">{set[lang]}</span>
            </label>
          </div>
        );
      })}
    </section>
  );
};
