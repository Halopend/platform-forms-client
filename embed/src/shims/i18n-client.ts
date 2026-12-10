// Replacement for upstream i18n/client.ts. Upstream lazy-loads each namespace over HTTP and reads
// the language from the URL; here the namespaces the builder uses are bundled and the language
// comes from the in-memory route set by the control.
import { useEffect } from "react";
import i18next from "i18next";
import { initReactI18next, useTranslation as reactUseTranslation } from "react-i18next";
import { useParams } from "./next-navigation";

import enCommon from "@i18n/translations/en/common.json";
import enFormBuilder from "@i18n/translations/en/form-builder.json";
import enFormClosed from "@i18n/translations/en/form-closed.json";
import enConfirmation from "@i18n/translations/en/confirmation.json";
import enReview from "@i18n/translations/en/review.json";
import enError from "@i18n/translations/en/error.json";
import enCaptcha from "@i18n/translations/en/captcha.json";
import enMyForms from "@i18n/translations/en/my-forms.json";
import frCommon from "@i18n/translations/fr/common.json";
import frFormBuilder from "@i18n/translations/fr/form-builder.json";
import frFormClosed from "@i18n/translations/fr/form-closed.json";
import frConfirmation from "@i18n/translations/fr/confirmation.json";
import frReview from "@i18n/translations/fr/review.json";
import frError from "@i18n/translations/fr/error.json";
import frCaptcha from "@i18n/translations/fr/captcha.json";
import frMyForms from "@i18n/translations/fr/my-forms.json";

export const resources = {
  en: {
    common: enCommon,
    "form-builder": enFormBuilder,
    "form-closed": enFormClosed,
    confirmation: enConfirmation,
    review: enReview,
    error: enError,
    captcha: enCaptcha,
    "my-forms": enMyForms,
  },
  fr: {
    common: frCommon,
    "form-builder": frFormBuilder,
    "form-closed": frFormClosed,
    confirmation: frConfirmation,
    review: frReview,
    error: frError,
    captcha: frCaptcha,
    "my-forms": frMyForms,
  },
};

// Upstream code also reaches for the default i18next instance directly (`import { t } from
// "i18next"`, lib/i18nHelpers.ts), so that is the instance configured here. It is this bundle's
// own copy of i18next, not one shared with the host page.
export const i18n = i18next;

void i18n.use(initReactI18next).init({
  resources,
  lng: "en",
  fallbackLng: "en",
  supportedLngs: ["en", "fr"],
  defaultNS: "common",
  fallbackNS: "common",
  ns: Object.keys(resources.en),
  interpolation: { escapeValue: false },
  react: { useSuspense: false },
  initAsync: false,
});

export function useTranslation(ns?: string | string[], options?: Record<string, unknown>) {
  const hook = reactUseTranslation(ns, { ...options, i18n });
  const locale = useParams().locale ?? null;

  useEffect(() => {
    if (locale !== null && hook.i18n.language !== locale) {
      void hook.i18n.changeLanguage(locale);
    }
  });

  return hook;
}

export default i18n;
