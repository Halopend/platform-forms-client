// Replacement for the upstream AddressComplete "use server" actions. The lookups call the
// Canada Post API with a server-held key, which an embedding page does not have, so address
// autocomplete returns no suggestions and the address fields are filled in by hand.
// The pure helpers below are copied from upstream unchanged.
import type { FormElement } from "@lib/types";
import type {
  AddressCompleteChoice,
  AddressCompleteResult,
  AddressElements,
} from "@clientComponents/forms/AddressComplete/types";
import type { Answer } from "@lib/responseDownloadFormats/types";
import type { Language } from "@lib/types/form-builder-types";

type Choices = { items: AddressCompleteChoice[]; error?: string | null };

export const getAddressCompleteChoices = async (
  _query: string,
  _countryCode: string,
  _language: string
): Promise<Choices> => ({ items: [], error: "API_KEY_MISSING" });

export const getSelectedAddress = async (
  _value: string,
  _countryCode: string,
  _language: Language
): Promise<{ address: AddressElements | null; error?: string | null }> => ({
  address: null,
  error: "API_KEY_MISSING",
});

export const getAddressCompleteRetrieve = async (
  _query: string,
  _countryCode: string,
  _language: string
): Promise<Choices> => ({ items: [], error: "API_KEY_MISSING" });

export const getAddressComponents = async (
  addressCompleteResult: AddressCompleteResult[],
  language: Language
) => {
  const englishResult = addressCompleteResult.find((result) => result.Language === "ENG");
  const frenchResult = addressCompleteResult.find((result) => result.Language === "FRE");

  let resultData = language === "en" ? englishResult : frenchResult;
  if (resultData === undefined) {
    resultData = addressCompleteResult[0];
  }

  let streetAddress =
    (resultData.POBoxNumber ? resultData.Line1 : "") +
    (resultData?.SubBuilding ? resultData?.SubBuilding + "-" : "") +
    resultData?.BuildingNumber +
    " " +
    resultData?.Street;

  if (streetAddress.trim() === "") streetAddress = resultData.Line1;
  if (streetAddress.trim() === "") streetAddress = resultData.Line2;

  return {
    streetAddress,
    city: resultData?.City,
    province: resultData?.ProvinceName,
    postalCode: resultData?.PostalCode,
    country: resultData?.CountryName,
  } as AddressElements;
};

export const getAddressAsString = async (address: AddressElements): Promise<string> =>
  `${address.streetAddress}, ${address.city}, ${address.province} ${address.postalCode} ${address.country}`;

export const getAddressAsAnswerElements = async (
  question: FormElement,
  address: AddressElements,
  extraTranslations: { [key: string]: { en: string; fr: string } }
): Promise<Answer[]> => {
  const answers: Answer[] = [];
  for (const key in address) {
    answers.push({
      questionId: question.id,
      questionEn: extraTranslations[key as keyof AddressElements].en,
      questionFr: extraTranslations[key as keyof AddressElements].fr,
      answer: address[key as keyof AddressElements],
    } as Answer);
  }
  return answers;
};

const nestedAddressPattern = /\s+-\s+\d+\s+(Addresses|Adresses)$/i;

export async function matchesAddressPattern(input: string): Promise<boolean> {
  return nestedAddressPattern.test(input);
}
