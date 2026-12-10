// Replacement for the upstream form filler "use server" actions. A submission from the preview
// is handed to the control, which writes it to the bound answers column when there is one.
import { getCurrentForm, getHostCallbacks, Json } from "../host";
import { getManagedDataItems, toManagedDataRefs } from "@lib/managedData";

// Answers hold the label a person saw. For questions fed by managed data the stable value of
// the chosen item is added under "managedDataValues", keyed by question id, so the answer still
// identifies the item after its label changes.
const referenceValues = (values: Json, form: unknown) => {
  const found: Record<string, { dataSet: string; value: string }> = {};
  const elements = (form as { elements?: unknown[] } | undefined)?.elements;
  for (const element of Array.isArray(elements) ? elements : []) {
    const refs = toManagedDataRefs(
      (element as { properties?: { managedChoices?: unknown } }).properties?.managedChoices
    );
    const id = String((element as { id?: unknown }).id);
    const answer = values[id];
    if (refs.length === 0 || typeof answer !== "string" || answer === "") continue;
    for (const ref of refs) {
      const item = getManagedDataItems(ref)?.find((it) => it.en === answer || it.fr === answer);
      if (item?.value) {
        found[id] = { dataSet: ref, value: item.value };
        break;
      }
    }
  }
  return found;
};

export async function isFormClosed(_formId: string): Promise<boolean> {
  return false;
}

export async function submitForm(
  values: Json,
  _language: string,
  formRecordOrId: { id: string } | string
): Promise<{ id: string; submissionId?: string; error?: Error; fileURLMap?: undefined }> {
  const id = typeof formRecordOrId === "string" ? formRecordOrId : formRecordOrId.id;
  const references = referenceValues(values, getCurrentForm());
  getHostCallbacks().onSubmit?.(
    Object.keys(references).length > 0 ? { ...values, managedDataValues: references } : values
  );
  return { id, submissionId: `embed-${Date.now()}` };
}
