// Replacement for the upstream form filler "use server" actions. A submission from the preview
// is handed to the control, which writes it to the bound answers column when there is one.
import { getCurrentForm, getHostCallbacks, Json } from "../host";
import { getManagedDataItems, toManagedDataRefs } from "@lib/managedData";

// Answers hold the label a person saw. For questions fed by managed data the stable value of
// the chosen item (a list of them for checkboxes) is added under "managedDataValues", keyed by
// question id, so the answer still identifies the item after its label changes.
const referenceValues = (values: Json, form: unknown) => {
  const found: Record<string, { dataSet: string; value: string | string[] }> = {};
  const elements = (form as { elements?: unknown[] } | undefined)?.elements;
  for (const element of Array.isArray(elements) ? elements : []) {
    const refs = toManagedDataRefs(
      (element as { properties?: { managedChoices?: unknown } }).properties?.managedChoices
    );
    const id = String((element as { id?: unknown }).id);
    const answer = values[id];
    // One label for a single choice, a list of labels for checkboxes.
    const labels = (Array.isArray(answer) ? answer : [answer]).filter(
      (label): label is string => typeof label === "string" && label !== ""
    );
    if (refs.length === 0 || labels.length === 0) continue;
    for (const ref of refs) {
      const items = getManagedDataItems(ref) ?? [];
      const chosen = labels
        .map((label) => items.find((it) => it.en === label || it.fr === label)?.value)
        .filter((value): value is string => Boolean(value));
      if (chosen.length > 0) {
        found[id] = { dataSet: ref, value: Array.isArray(answer) ? chosen : chosen[0] };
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
