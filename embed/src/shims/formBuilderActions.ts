// Replacement for the upstream "use server" module form-builder/actions.ts.
// Persistence is handled by the control: gcforms/App.tsx watches the template store and writes
// the template JSON to the bound column, so these only have to satisfy the upstream callers.
import type { FormProperties, FormRecord } from "@lib/types";
import { validateTemplate } from "@lib/utils/form-builder/validate";
import { i18n } from "./i18n-client";
import { FORM_ID, getHostCallbacks, takeSaveRequest } from "../host";

import address from "@public/static/templates/address.json";
import attestation from "@public/static/templates/attestation.json";
import contact from "@public/static/templates/contact.json";
import departments from "@public/static/templates/departments.json";
import firstMiddleLastName from "@public/static/templates/firstMiddleLastName.json";
import name from "@public/static/templates/name.json";

const blockTemplates: Record<string, unknown> = {
  address,
  attestation,
  contact,
  departments,
  firstMiddleLastName,
  name,
};

export type CreateOrUpdateTemplateType = {
  id?: string;
  formConfig: FormProperties;
  name?: string;
  [key: string]: unknown;
};

const toRecord = (formConfig: FormProperties, recordName?: string) =>
  ({
    id: FORM_ID,
    name: recordName ?? "",
    form: formConfig,
    isPublished: false,
    securityAttribute: "Protected A",
    updatedAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
  }) as unknown as FormRecord;

export const createOrUpdateTemplate = async ({
  formConfig,
  name: recordName,
}: CreateOrUpdateTemplateType): Promise<{ formRecord: FormRecord | null; error?: string }> => {
  const validationResult = validateTemplate(formConfig);
  const pressed = takeSaveRequest();
  if (!validationResult.valid) {
    return { formRecord: null, error: "validationError" };
  }
  // Save draft pressed: the host saves its record, and says so when it cannot.
  const onSave = getHostCallbacks().onSave;
  if (pressed && onSave) {
    const problem = await onSave(JSON.stringify(formConfig));
    if (problem !== undefined) return { formRecord: null, error: "hostSaveFailed" };
  }
  return { formRecord: toRecord(formConfig, recordName) };
};

export const updateTemplate = async (
  _command: unknown
): Promise<{ formRecord: FormRecord | null; error?: string }> => ({ formRecord: null });

const unavailable = async (..._args: unknown[]) => ({
  success: false,
  error: "Not available in the embedded builder",
});

export const updateTemplateUsers = unavailable;
export const sendResponsesToVault = unavailable;
export const shareForm = unavailable;
export const getFormTemplate = async (_id: string) => null;

const t = (lng: "en" | "fr", key: string | string[]) =>
  i18n.t(key as string, { lng, ns: "form-builder" }) as string;

export const getTranslatedElementProperties = async (type: string) => ({
  description: {
    en: t("en", [`defaultElementDescription.${type}`, ""]),
    fr: t("fr", [`defaultElementDescription.${type}`, ""]),
  },
  label: {
    en: t("en", [`defaultElementLabel.${type}`, ""]),
    fr: t("fr", [`defaultElementLabel.${type}`, ""]),
  },
});

export const getTranslatedProperties = async (type: string) => ({
  en: t("en", type),
  fr: t("fr", type),
});

export const getTranslatedDynamicRowProperties = async () => ({
  rowTitleEn: t("en", "dynamicRow.defaultRowTitle"),
  rowTitleFr: t("fr", "dynamicRow.defaultRowTitle"),
  addButtonTextEn: t("en", "dynamicRow.defaultAddButtonText"),
  removeButtonTextEn: t("en", "dynamicRow.defaultRemoveButtonText"),
  addButtonTextFr: t("fr", "dynamicRow.defaultAddButtonText"),
  removeButtonTextFr: t("fr", "dynamicRow.defaultRemoveButtonText"),
});

export const loadBlockTemplate = async ({
  type,
}: {
  type: string;
}): Promise<{ data?: []; error?: string }> => {
  const data = blockTemplates[type];
  if (!data) return { data: [], error: "Invalid template type" };
  // Callers mutate the returned elements, so hand out a copy.
  return { data: JSON.parse(JSON.stringify(data)) as [] };
};
