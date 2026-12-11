// Adapted from upstream form-builder/[id]/preview/Preview.tsx. The form rendering is the same;
// what is left out is tied to the GC Forms service: the sign-in prompt, the links to the
// responses pages and the closing-date redirect.
import React, { useState } from "react";

import { useTranslation } from "./shims/i18n-client";
import { PreviewNavigation } from "@formBuilder/[id]/preview/PreviewNavigation";
import { PreviewFormWrapper } from "@formBuilder/[id]/preview/PreviewFormWrapper";
import { getRenderedForm, mergeFormValuesWithInitialValues } from "@lib/formBuilder";
import { FormProperties, PublicFormRecord, Responses } from "@lib/types";
import { Form } from "@clientComponents/forms/Form/Form";
import { answersIn, visitedPages, withStoredOptions } from "./submission";
import { ReadOnly } from "./ReadOnly";
import { RichText } from "@clientComponents/forms";
import { GcdsH1 } from "@serverComponents/globals/GcdsH1";
import { GcdsHeader } from "@serverComponents/globals/GcdsHeader/GcdsHeader";
import { BrandHeader } from "@serverComponents/globals/GcdsHeader/BrandHeader";
import { BackArrowIcon } from "@serverComponents/icons";
import {
  LocalizedElementProperties,
  LocalizedFormProperties,
} from "@lib/types/form-builder-types";
import { useTemplateStore } from "@lib/store/useTemplateStore";
import { GCFormsProvider } from "@lib/hooks/useGCFormContext";
import { safeJSONParse } from "@lib/utils";
import { defaultForm } from "@lib/store/defaults";
import { useManagedData } from "@lib/managedData/useManagedData";
import { FORM_ID, setCurrentForm } from "./host";

/**
 * The form as respondents see it. With `submission`, the answers someone gave, filled in and
 * read-only: no submit button, no language toggle, every page shown.
 */
export const PreviewScreen = ({ submission }: { submission?: Record<string, unknown> } = {}) => {
  const { getSchema, getSecurityAttribute, changeKey } = useTemplateStore((s) => ({
    getSchema: s.getSchema,
    getSecurityAttribute: s.getSecurityAttribute,
    changeKey: s.changeKey,
  }));
  const { localizeField, translationLanguagePriority, getLocalizationAttribute } =
    useTemplateStore((s) => ({
      localizeField: s.localizeField,
      translationLanguagePriority: s.translationLanguagePriority,
      getLocalizationAttribute: s.getLocalizationAttribute,
    }));

  const { t } = useTranslation(["common", "form-builder", "confirmation"]);
  const [sent, setSent] = useState<string | null>();

  const schema = safeJSONParse<FormProperties>(getSchema()) || defaultForm;
  const language = translationLanguagePriority;

  // Lists from asynchronous sources (Dataverse) are loaded before the form is drawn.
  const managedData = useManagedData(schema.elements);

  // A submission: lists that could not load show the stored answer instead; choice answers in
  // the viewer's language; only the pages the answers led through.
  const failed = new Set(managedData.failures.map(({ ref }) => ref));
  const base = submission ? withStoredOptions(schema, submission, failed) : schema;
  const shown = submission ? answersIn(base, submission, language) : undefined;
  const formRecord: PublicFormRecord = {
    id: FORM_ID,
    form: shown ? visitedPages(base, shown) : base,
    isPublished: false,
    securityAttribute: getSecurityAttribute(),
  };

  setCurrentForm(formRecord.form);

  const currentForm = getRenderedForm(formRecord, language);
  const brand = formRecord.form.brand ?? null;
  const hasCustomBrand = brand?.logoEn && brand?.logoFr;
  const confirmation = formRecord.form.confirmation
    ? formRecord.form.confirmation[localizeField(LocalizedElementProperties.DESCRIPTION, language)]
    : "";

  return (
    <div className="max-w-4xl">
      {!submission && (
        <>
          <PreviewNavigation />
          <div className="h-12"></div>
        </>
      )}
      <div
        className="border-blue-focus mb-8 border-3 border-dashed bg-white p-4"
        {...getLocalizationAttribute()}
        data-testid="preview-container"
      >
        {sent && (
          <button className="clear-both mt-4 block" onClick={() => setSent(null)}>
            <BackArrowIcon className="inline-block" /> {t("backToForm", { ns: "form-builder" })}
          </button>
        )}

        <div className="gc-formview gc-form-preview-header">
          {hasCustomBrand ? (
            <BrandHeader
              brand={brand}
              pathname={""}
              language={language}
              showLanguageToggle={false}
              skipLink={false}
            />
          ) : (
            <GcdsHeader
              pathname={""}
              language={language}
              showLanguageToggle={false}
              skipLink={false}
            />
          )}
        </div>

        {submission && managedData.failures.length > 0 && (
          <p role="status" className="gc-formview my-4 border-l-4 border-slate-500 bg-slate-50 p-3 text-sm">
            {language === "fr"
              ? "Certaines listes n’ont pu être chargées : seules les réponses choisies y sont affichées."
              : "Some lists could not be loaded: only the chosen answers are shown for them."}
          </p>
        )}
        {!submission && managedData.failures.length > 0 && (
          <div role="alert" className="my-4 border-l-4 border-red-700 bg-red-50 p-3 text-sm">
            <strong>{t("managedList.unavailable", { ns: "form-builder" })}</strong>
            <ul className="list-disc pl-6">
              {managedData.failures.map(({ ref, error }) => (
                <li key={ref}>
                  {ref}: {error}
                </li>
              ))}
            </ul>
          </div>
        )}

        {!managedData.ready ? (
          <p className="gc-formview">{t("managedList.loading", { ns: "form-builder" })}</p>
        ) : submission ? (
          <div className="gc-formview">
            <GcdsH1 className="mt-4">
              {formRecord.form[localizeField(LocalizedFormProperties.TITLE, language)] ||
                t("gcFormsTest", { ns: "form-builder" })}
            </GcdsH1>
            <GCFormsProvider formRecord={formRecord}>
              <ReadOnly>
                <Form
                  key={`${FORM_ID}:${changeKey}:submission`}
                  formRecord={formRecord}
                  isPreview={true}
                  language={language}
                  t={t}
                  initialValues={mergeFormValuesWithInitialValues(
                    formRecord,
                    language,
                    shown as Responses
                  )}
                  renderSubmit={() => <></>}
                  onSuccess={() => undefined}
                  currentGroup={null}
                >
                  {currentForm}
                </Form>
              </ReadOnly>
            </GCFormsProvider>
          </div>
        ) : sent ? (
          <div className="gc-formview">
            <GcdsH1 tabIndex={-1}>{t("title", { ns: "confirmation", lng: language })}</GcdsH1>
            <RichText {...getLocalizationAttribute()}>{confirmation}</RichText>
          </div>
        ) : (
          <div className="gc-formview">
            <GcdsH1 className="mt-4">
              {formRecord.form[localizeField(LocalizedFormProperties.TITLE, language)] ||
                t("gcFormsTest", { ns: "form-builder" })}
            </GcdsH1>
            <GCFormsProvider formRecord={formRecord}>
              <PreviewFormWrapper
                key={`${FORM_ID}:${changeKey}`}
                formRecord={formRecord}
                disableSubmit={currentForm.length === 0}
                setSent={setSent}
              >
                {currentForm}
              </PreviewFormWrapper>
            </GCFormsProvider>
          </div>
        )}
      </div>
    </div>
  );
};
