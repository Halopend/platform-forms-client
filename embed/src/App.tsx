// Composition root for the GC Forms builder inside a host page. It mirrors upstream
// form-builder/[id]/layout.tsx and the edit, translate, logic and preview pages, minus the
// server-side loading, authentication, edit locks, publishing, settings and responses.
import React, { useContext, useEffect, useRef } from "react";

import { TemplateStoreProvider, TemplateStoreContext } from "@lib/store/useTemplateStore";
import { SaveTemplateProvider } from "@lib/hooks/form-builder/useTemplateContext";
import { RefStoreProvider } from "@lib/hooks/form-builder/useRefStore";
import { GroupStoreProvider } from "@lib/groups/useGroupStore";
import {
  FormBuilderConfigProvider,
  formBuilderConfigDefault,
} from "@lib/hooks/useFormBuilderConfig";
import type { FormProperties } from "@lib/types";
import type { Language } from "@lib/types/form-builder-types";

import { ToastContainer } from "@formBuilder/components/shared/Toast";
import { RightPanel } from "@formBuilder/components/shared/right-panel/RightPanel";
import { EditWithGroups } from "@formBuilder/[id]/edit/components/EditWithGroups";
import { DynamicRowDialog } from "@formBuilder/components/dialogs/DynamicRowDialog/DynamicRowDialog";
import { MoreDialog } from "@formBuilder/[id]/components/dialogs/MoreDialog/MoreDialog";
import { RulesDialog } from "@formBuilder/[id]/components/dialogs/RulesDialog/RulesDialog";
import { TranslateWithGroups } from "@formBuilder/[id]/edit/translate/components/TranslateWithGroups";
import { FlowWithProvider } from "@formBuilder/[id]/edit/logic/components/flow/FlowWithProvider";
import { LogicNavigation } from "@formBuilder/[id]/edit/logic/components/LogicNavigation";
import { EndMarker } from "@formBuilder/[id]/edit/logic/components/flow/EndMarker";
import { PreviewScreen } from "./PreviewScreen";
import { SkipLinkReusable } from "@clientComponents/globals/SkipLinkReusable";
import { LogicSectionArrowIcon } from "@serverComponents/icons/LogicSectionArrowIcon";
import { LogicOptionArrowIcon } from "@serverComponents/icons/LogicOptionArrowIcon";
import { NavEditIcon, NavPreviewIcon } from "@serverComponents/icons";
import { LangSwitcher } from "@formBuilder/components/shared/LangSwitcher";

import { useTranslation } from "./shims/i18n-client";
import { navigate, usePathname } from "./shims/next-navigation";
import { FORM_ID, requestSave } from "./host";

export type Mode = "builder" | "player" | "submission";

export interface AppProps {
  mode: Mode;
  /** Submission mode: the answers to show, filled in and read-only. */
  answers?: Record<string, unknown>;
  locale: Language;
  template: FormProperties | undefined;
  onTemplateChange: (templateJson: string) => void;
  onClose?: () => void;
  registerFlush: (flush: () => void) => void;
}

const SAVE_DELAY_MS = 400;

const route = (locale: string, screen: string) => `/${locale}/form-builder/${FORM_ID}/${screen}`;

// Writes the template back to the control whenever the builder changes it.
const TemplateBridge = ({
  onTemplateChange,
  registerFlush,
}: Pick<AppProps, "onTemplateChange" | "registerFlush">) => {
  const store = useContext(TemplateStoreContext);
  const onChange = useRef(onTemplateChange);
  onChange.current = onTemplateChange;

  useEffect(() => {
    if (!store) return;
    // Loading normalises the template (schema migration, default pages). That is not an edit,
    // so the baseline is taken after load and only later differences are written back.
    let last = store.getState().getSchema();
    let timer: ReturnType<typeof setTimeout> | undefined;

    const flush = () => {
      if (timer) clearTimeout(timer);
      timer = undefined;
      const next = store.getState().getSchema();
      if (next === last) return;
      last = next;
      // The store pretty-prints; the column has a size limit, so store it compact.
      let compact = next;
      try {
        compact = JSON.stringify(JSON.parse(next));
      } catch {
        // Not expected (the store serialises its own state); pass it through unchanged.
      }
      onChange.current(compact);
    };

    registerFlush(flush);

    const unsubscribe = store.subscribe(
      (state) => state.form,
      () => {
        if (timer) clearTimeout(timer);
        timer = setTimeout(flush, SAVE_DELAY_MS);
      }
    );

    return () => {
      unsubscribe();
      flush();
      registerFlush(() => undefined);
    };
  }, [store, registerFlush]);

  return null;
};

const Legend = () => {
  const { t } = useTranslation("form-builder");
  return (
    <div className="my-6">
      <div className="mb-4 flex text-base italic">
        <span className="inline-block pr-4">
          <LogicOptionArrowIcon className="inline-block" />
        </span>
        <span className="inline-block">{t("logic.legend.option")}</span>
      </div>
      <div className="flex text-base italic">
        <span className="inline-block pr-4">
          <LogicSectionArrowIcon />
        </span>
        <span className="inline-block">{t("logic.legend.page")}</span>
      </div>
    </div>
  );
};

const LogicScreen = ({ locale }: { locale: Language }) => {
  const { t } = useTranslation("form-builder");
  return (
    <div id={FORM_ID}>
      <h1 className="sr-only">{t("edit")}</h1>
      <h2 className="mb-4 border-0" id="logicTitle" tabIndex={-1}>
        {t("logic.heading")}
      </h2>
      <SkipLinkReusable anchor="#rightPanelTitle">{t("skipLink.logicSetup")}</SkipLinkReusable>
      <Legend />
      <LogicNavigation />
      <div className="flow-container my-4 w-full border-1">
        <EndMarker />
        <FlowWithProvider lang={locale} />
      </div>
    </div>
  );
};

// Upstream renders ordinary links to other parts of the GC Forms site. Inside the control those
// would navigate the host application away from the record being edited, so internal routes
// are resolved here (or dropped when the control has no such screen) and external links open
// in a new tab.
const SCREENS = /\/form-builder\/[^/]+\/(edit\/translate|edit\/logic|edit|preview)\/?$/;

const guardLinks = (event: React.MouseEvent<HTMLElement>) => {
  const anchor = (event.target as HTMLElement).closest?.("a[href]") as HTMLAnchorElement | null;
  if (!anchor || event.defaultPrevented) return;
  const href = anchor.getAttribute("href") ?? "";
  if (anchor.hasAttribute("download") || /^(#|mailto:|tel:|blob:|data:)/.test(href)) return;
  if (/^(https?:)?\/\//.test(href)) {
    anchor.target = "_blank";
    anchor.rel = "noopener noreferrer";
    return;
  }
  event.preventDefault();
  if (SCREENS.test(href.split("?")[0])) navigate(href);
};

// Upstream's Save draft button (SaveButton.tsx) sits in its status line, the one element marked
// aria-live="polite" with a data-id. A press there is noted so that the save it starts also saves
// the host's record; saves upstream makes on its own are not.
const noteSavePress = (event: React.MouseEvent<HTMLElement>) => {
  const target = event.target as HTMLElement;
  if (target.closest?.('[aria-live="polite"][data-id] button')) requestSave();
};

const NavButton = ({
  active,
  onClick,
  children,
}: React.PropsWithChildren<{ active: boolean; onClick: () => void }>) => (
  <button
    type="button"
    aria-current={active ? "page" : undefined}
    onClick={onClick}
    className={
      "flex items-center gap-2 rounded-md border-1 px-4 py-2 text-base " +
      (active
        ? "border-slate-800 bg-slate-800 text-white [&_svg]:fill-white"
        : "border-slate-300 bg-white text-slate-800 hover:bg-slate-100")
    }
  >
    {children}
  </button>
);

const Shell = ({ locale, onClose }: { locale: Language; onClose?: () => void }) => {
  const { t } = useTranslation(["form-builder", "common"]);
  const pathname = usePathname();
  const screen = pathname.endsWith("/preview")
    ? "preview"
    : pathname.endsWith("/translate")
      ? "translate"
      : pathname.endsWith("/logic")
        ? "logic"
        : "edit";

  return (
    <div className="flex min-h-screen flex-col" onClick={guardLinks} onClickCapture={noteSavePress}>
      <header className="flex items-center gap-4 border-b-1 border-slate-300 bg-white px-6 py-3">
        <strong className="text-lg">{t("gcForms")}</strong>
        <nav aria-label={t("navLabelFormBuilder")} className="flex gap-2">
          <NavButton
            active={screen !== "preview"}
            onClick={() => navigate(route(locale, "edit"))}
          >
            <NavEditIcon /> {t("edit")}
          </NavButton>
          <NavButton
            active={screen === "preview"}
            onClick={() => navigate(route(locale, "preview"))}
          >
            <NavPreviewIcon /> {t("test")}
          </NavButton>
        </nav>
        {(screen === "edit" || screen === "logic") && (
          <div className="ml-4">
            <LangSwitcher descriptionLangKey="editingIn" />
          </div>
        )}
        <span className="grow" />
        {onClose && (
          <button
            type="button"
            className="rounded-md border-1 border-slate-800 bg-white px-4 py-2 text-base hover:bg-slate-100"
            onClick={onClose}
          >
            {locale === "fr" ? "Fermer" : "Close"}
          </button>
        )}
      </header>
      <div className="bg-gray-soft flex shrink-0 grow basis-auto flex-col">
        <ToastContainer containerId="default" />
        <ToastContainer limit={1} containerId="wide" autoClose={10000} width="600px" />
        <ToastContainer containerId="error-persistent" autoClose={false} width="600px" />
        <div className="relative flex w-full grow gap-7 pl-7">
          <main
            id="content"
            className="form-builder my-7 min-h-[calc(100vh-300px)] w-full"
            tabIndex={-1}
          >
            {screen === "edit" && (
              <>
                <EditWithGroups id={FORM_ID} hasDraft={true} locale={locale} />
                <DynamicRowDialog />
                <MoreDialog />
                <RulesDialog />
              </>
            )}
            {screen === "translate" && <TranslateWithGroups />}
            {screen === "logic" && <LogicScreen locale={locale} />}
            {screen === "preview" && <PreviewScreen />}
          </main>
          <RightPanel id={FORM_ID} lang={locale} />
        </div>
      </div>
    </div>
  );
};

const Player = ({ submission }: { submission?: Record<string, unknown> }) => (
  <div className="bg-white p-4" onClick={guardLinks}>
    <ToastContainer containerId="default" />
    <ToastContainer limit={1} containerId="wide" autoClose={10000} width="600px" />
    <PreviewScreen submission={submission} />
  </div>
);

export const App = ({
  mode,
  answers,
  locale,
  template,
  onTemplateChange,
  onClose,
  registerFlush,
}: AppProps) => (
  <FormBuilderConfigProvider formBuilderConfig={{ ...formBuilderConfigDefault, langSwitcherInHeader: true }}>
    <TemplateStoreProvider id={FORM_ID} locale={locale} {...(template ? { form: template } : {})}>
      <SaveTemplateProvider>
        <RefStoreProvider>
          <GroupStoreProvider>
            {mode === "builder" ? (
              <>
                <TemplateBridge onTemplateChange={onTemplateChange} registerFlush={registerFlush} />
                <Shell locale={locale} onClose={onClose} />
              </>
            ) : (
              <Player submission={mode === "submission" ? (answers ?? {}) : undefined} />
            )}
          </GroupStoreProvider>
        </RefStoreProvider>
      </SaveTemplateProvider>
    </TemplateStoreProvider>
  </FormBuilderConfigProvider>
);
