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
import {
  chooseManagedDataQuestionType,
  getManagedDataFailure,
  getManagedDataItems,
} from "@lib/managedData";
import { useManagedData } from "@lib/managedData/useManagedData";
import {
  ManagedDataPresentationFields,
  type ManagedDataPresentationValue,
} from "@formBuilder/components/shared/ManagedDataPresentationFields";
import type { ManagedDataSetListing } from "@lib/managedData/useManagedDataSets";
import { FormElementTypes } from "@lib/types";
import { toManagedDataElementType } from "@lib/utils/form-builder/managedDataElement";

/** Options drawn in a full-list preview; the rest are summarised. */
const PREVIEW_LIST_MAX = 8;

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

  const initial = (): ManagedDataPresentationValue => ({
    selection: dataSet.selection ?? "single",
    display: dataSet.display ?? "auto",
  });
  const [presentation, setPresentation] = useState(initial);
  useEffect(() => {
    setPresentation(initial());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataSet.ref, dataSet.selection, dataSet.display]);

  const count = ready && !failed ? items?.length : undefined;
  const { type } = chooseManagedDataQuestionType(count, presentation.selection, presentation.display);

  // The Add button creates the question as chosen here.
  useEffect(() => {
    onAddTypeChange?.(toManagedDataElementType(dataSet.ref, presentation));
  }, [onAddTypeChange, dataSet.ref, presentation]);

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

      <div className="mb-4">
        <ManagedDataPresentationFields
          idPrefix="managed-data"
          value={presentation}
          count={count}
          onChange={setPresentation}
        />
      </div>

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
