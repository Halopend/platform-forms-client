"use client";
import React, { useEffect, useMemo, useState } from "react";
import { useTranslation } from "@i18n/client";
import { ExampleWrapper } from "./ExampleWrapper";
import {
  Checkbox,
  Combobox,
  Description,
  Dropdown,
  FormGroup,
  Label,
  Radio,
} from "@clientComponents/forms";
import { getManagedDataFailure, getManagedDataItems } from "@lib/managedData";
import type { ManagedDataDisplay, ManagedDataSelection } from "@lib/managedData/types";
import { useManagedData } from "@lib/managedData/useManagedData";
import type { ManagedDataSetListing } from "@lib/managedData/useManagedDataSets";
import { FormElementTypes } from "@lib/types";
import {
  chooseManagedDataQuestionType,
  toManagedDataElementType,
} from "@lib/utils/form-builder/managedDataElement";

/** Options drawn in a full-list preview; the rest are summarised. */
const PREVIEW_LIST_MAX = 8;

const DISPLAYS: ManagedDataDisplay[] = ["auto", "dropdown", "list", "search"];
const SELECTIONS: ManagedDataSelection[] = ["single", "multiple"];

const selectClass = "gc-dropdown mb-0 mt-1 w-full max-w-full";

/**
 * Description panel for a managed data set entry in the "Add form element" dialog. The maker
 * chooses whether respondents pick one option or several, and how the options are shown; the
 * data set's own settings are the starting point. The preview is drawn as the question will be.
 */
export const ManagedDataSet = ({
  dataSet,
  sourceName,
  onAddTypeChange,
}: {
  dataSet: ManagedDataSetListing;
  sourceName: string;
  onAddTypeChange?: (type: string) => void;
}) => {
  const { t, i18n } = useTranslation("form-builder");
  const lang = i18n.language === "fr" ? "fr" : "en";
  // A stand-in element so the data set is loaded the same way a form question loads it.
  const elements = useMemo(() => [{ properties: { managedChoices: dataSet.ref } }], [dataSet.ref]);
  const { ready } = useManagedData(elements);
  const items = getManagedDataItems(dataSet.ref);
  const failed = getManagedDataFailure(dataSet.ref);
  const name = dataSet[lang];

  const [selection, setSelection] = useState<ManagedDataSelection>(dataSet.selection ?? "single");
  const [display, setDisplay] = useState<ManagedDataDisplay>(dataSet.display ?? "auto");
  useEffect(() => {
    setSelection(dataSet.selection ?? "single");
    setDisplay(dataSet.display ?? "auto");
  }, [dataSet.ref, dataSet.selection, dataSet.display]);

  const count = ready && !failed ? items?.length : undefined;
  const { type } = chooseManagedDataQuestionType(count, selection, display);
  const automatic = chooseManagedDataQuestionType(count, selection, "auto").type;

  useEffect(() => {
    onAddTypeChange?.(toManagedDataElementType(dataSet.ref, type));
  }, [onAddTypeChange, dataSet.ref, type]);

  const labels = (items ?? []).map((item) => item[lang]);
  const shown = labels.slice(0, PREVIEW_LIST_MAX);
  const more = labels.length - shown.length;

  return (
    <>
      <h3 className="mb-0">{name}</h3>
      <p>{t("addElementDialog.managedData.description", { name, source: sourceName })}</p>
      <p className="text-sm" aria-live="polite">
        {!ready
          ? t("addElementDialog.managedData.loading")
          : failed
            ? t("addElementDialog.managedData.unavailable")
            : t("addElementDialog.managedData.count", { count: items?.length ?? 0 })}
      </p>

      <div className="mb-4 grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="managed-data-selection" className="text-sm font-bold">
            {t("addElementDialog.managedData.selection.label")}
          </label>
          <select
            id="managed-data-selection"
            data-testid="managed-data-selection"
            className={selectClass}
            value={selection}
            onChange={(event) => setSelection(event.target.value as ManagedDataSelection)}
          >
            {SELECTIONS.map((option) => (
              <option key={option} value={option}>
                {t(`addElementDialog.managedData.selection.${option}`)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="managed-data-display" className="text-sm font-bold">
            {t("addElementDialog.managedData.display.label")}
          </label>
          <select
            id="managed-data-display"
            data-testid="managed-data-display"
            className={selectClass}
            value={display}
            onChange={(event) => setDisplay(event.target.value as ManagedDataDisplay)}
            aria-describedby={selection === "multiple" ? "managed-data-display-note" : undefined}
          >
            {DISPLAYS.map((option) => (
              <option
                key={option}
                value={option}
                disabled={selection === "multiple" && (option === "dropdown" || option === "search")}
              >
                {option === "auto"
                  ? t("addElementDialog.managedData.display.auto", {
                      type: t(`addElementDialog.managedData.questionType.${automatic}`),
                    })
                  : t(`addElementDialog.managedData.display.${option}`)}
              </option>
            ))}
          </select>
        </div>
      </div>
      {selection === "multiple" && (
        <p id="managed-data-display-note" className="text-sm">
          {t("addElementDialog.managedData.display.multipleListOnly")}
        </p>
      )}

      {ready && !failed && (
        <ExampleWrapper>
          {type === FormElementTypes.radio || type === FormElementTypes.checkbox ? (
            <FormGroup name="managed-data-example">
              <legend className="gcds-label">{name}</legend>
              <Description>
                {type === FormElementTypes.radio
                  ? t("addElementDialog.radio.selectOnlyOne")
                  : t("addElementDialog.checkbox.selectAllThatApply")}
              </Description>
              <div className="overflow-hidden">
                {shown.map((label, index) =>
                  type === FormElementTypes.radio ? (
                    <Radio
                      key={index}
                      id={`managed-data-example-${index}`}
                      label={label}
                      value={label}
                      required={false}
                      name="managed-data-example"
                    />
                  ) : (
                    <Checkbox
                      key={index}
                      id={`managed-data-example-${index}`}
                      label={label}
                      name={`managed-data-example-${index}`}
                    />
                  )
                )}
              </div>
              {more > 0 && (
                <p className="text-sm">
                  {t("addElementDialog.managedData.count", { count: more })} …
                </p>
              )}
            </FormGroup>
          ) : (
            <>
              <Label htmlFor="managed-data-example" className="gcds-label">
                {name}
              </Label>
              <Description id="desc-managed-data-example">
                {type === FormElementTypes.combobox
                  ? t("addElementDialog.managedData.example")
                  : t("addElementDialog.dropdown.selectOne")}
              </Description>
              <div className="overflow-hidden p-2">
                {type === FormElementTypes.combobox ? (
                  <Combobox
                    name="managed-data-example"
                    id="managed-data-example"
                    ariaDescribedBy="desc-managed-data-example"
                    choices={labels}
                  />
                ) : (
                  <Dropdown name="managed-data-example" id="managed-data-example" choices={labels} />
                )}
              </div>
            </>
          )}
        </ExampleWrapper>
      )}
    </>
  );
};
