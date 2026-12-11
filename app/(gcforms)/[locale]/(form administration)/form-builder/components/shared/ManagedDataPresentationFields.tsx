"use client";
import React from "react";
import { useTranslation } from "@i18n/client";
import {
  chooseManagedDataQuestionType,
  type ManagedDataDisplay,
  type ManagedDataSelection,
} from "@lib/managedData";

export type ManagedDataPresentationValue = {
  selection: ManagedDataSelection;
  display: ManagedDataDisplay;
};

const SELECTIONS: ManagedDataSelection[] = ["single", "multiple"];
const DISPLAYS: ManagedDataDisplay[] = ["auto", "dropdown", "list", "search"];

/**
 * The two choices behind a question fed by managed data: one option or several, and how the
 * options are shown. Several options only come as a full list, so the other displays are turned
 * off while it is chosen. `count` (the number of options, when known) names what "automatic"
 * currently means.
 */
export const ManagedDataPresentationFields = ({
  idPrefix,
  value,
  count,
  onChange,
  disabled = false,
  columns = 2,
}: {
  idPrefix: string;
  value: ManagedDataPresentationValue;
  count: number | undefined;
  onChange: (value: ManagedDataPresentationValue) => void;
  disabled?: boolean;
  /** Side by side (2) where there is room, or stacked (1) in a narrow panel. */
  columns?: 1 | 2;
}) => {
  const { t } = useTranslation("form-builder");
  const automatic = chooseManagedDataQuestionType(count, value.selection, "auto").type;
  const multiple = value.selection === "multiple";
  const noteId = `${idPrefix}-display-note`;

  const radio = (
    group: "selection" | "display",
    option: string,
    label: string,
    checked: boolean,
    onSelect: () => void,
    optionDisabled = false
  ) => {
    const id = `${idPrefix}-${group}-${option}`;
    return (
      <div className="gc-input-radio" key={option}>
        <input
          className="gc-radio__input"
          id={id}
          type="radio"
          name={`${idPrefix}-${group}`}
          value={option}
          checked={checked}
          disabled={disabled || optionDisabled}
          onChange={onSelect}
          data-testid={`${idPrefix}-${group}-${option}`}
        />
        <label className="gc-radio-label" htmlFor={id}>
          <span className="radio-label-text">{label}</span>
        </label>
      </div>
    );
  };

  return (
    <div className={`grid grid-cols-1 gap-x-6 gap-y-3 ${columns === 2 ? "sm:grid-cols-2" : ""}`}>
      <fieldset className="mb-0">
        <legend className="mb-1 text-sm font-bold">
          {t("addElementDialog.managedData.selection.label")}
        </legend>
        {SELECTIONS.map((selection) =>
          radio(
            "selection",
            selection,
            t(`addElementDialog.managedData.selection.${selection}`),
            value.selection === selection,
            () =>
              onChange({
                selection,
                // A dropdown or searchable list exists for one option only.
                display:
                  selection === "multiple" &&
                  (value.display === "dropdown" || value.display === "search")
                    ? "list"
                    : value.display,
              })
          )
        )}
      </fieldset>
      <fieldset className="mb-0" aria-describedby={multiple ? noteId : undefined}>
        <legend className="mb-1 text-sm font-bold">
          {t("addElementDialog.managedData.display.label")}
        </legend>
        {DISPLAYS.map((display) =>
          radio(
            "display",
            display,
            display === "auto"
              ? t("addElementDialog.managedData.display.auto", {
                  type: t(`addElementDialog.managedData.questionType.${automatic}`),
                })
              : t(`addElementDialog.managedData.display.${display}`),
            value.display === display,
            () => onChange({ ...value, display }),
            multiple && (display === "dropdown" || display === "search")
          )
        )}
      </fieldset>
      {multiple && (
        <p id={noteId} className="col-span-full text-sm">
          {t("addElementDialog.managedData.display.multipleListOnly")}
        </p>
      )}
    </div>
  );
};
