"use client";
import React, { useMemo } from "react";
import { useTranslation } from "@i18n/client";
import { ExampleWrapper } from "./ExampleWrapper";
import { Combobox, Description, Label } from "@clientComponents/forms";
import { getManagedDataFailure, getManagedDataItems } from "@lib/managedData";
import { useManagedData } from "@lib/managedData/useManagedData";
import type { ManagedDataSetListing } from "@lib/managedData/useManagedDataSets";

/** Description panel for a managed data set entry in the "Add form element" dialog. */
export const ManagedDataSet = ({
  dataSet,
  sourceName,
}: {
  dataSet: ManagedDataSetListing;
  sourceName: string;
}) => {
  const { t, i18n } = useTranslation("form-builder");
  const lang = i18n.language === "fr" ? "fr" : "en";
  // A stand-in element so the data set is loaded the same way a form question loads it.
  const elements = useMemo(() => [{ properties: { managedChoices: dataSet.ref } }], [dataSet.ref]);
  const { ready } = useManagedData(elements);
  const items = getManagedDataItems(dataSet.ref);
  const failed = getManagedDataFailure(dataSet.ref);
  const name = dataSet[lang];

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

      {ready && !failed && (
        <ExampleWrapper>
          <Label htmlFor="managed-data-example" id="label-managed-data-example" className="gcds-label">
            {name}
          </Label>
          <Description id="desc-managed-data-example">
            {t("addElementDialog.managedData.example")}
          </Description>
          <div className="overflow-hidden p-2">
            <Combobox
              name="managed-data-example"
              id="managed-data-example"
              ariaDescribedBy="desc-managed-data-example"
              choices={(items ?? []).map((item) => item[lang])}
            />
          </div>
        </ExampleWrapper>
      )}
    </>
  );
};
