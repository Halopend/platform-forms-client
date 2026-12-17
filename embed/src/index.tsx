// Public surface of the embeddable GC Forms form builder. A host page only talks to the
// application through this module.
import React from "react";
import { createRoot, Root } from "react-dom/client";

import type { FormProperties } from "@lib/types";

import { App, Mode } from "./App";
import { navigate } from "./shims/next-navigation";
import { i18n } from "./shims/i18n-client";
import { FORM_ID, Json, setHostCallbacks } from "./host";
import {
  clearManagedDataCache,
  registerManagedDataSource,
  unregisterManagedDataSource,
} from "@lib/managedData";
import type { ManagedDataSource } from "@lib/managedData";
import { setRepeatingSetTargets } from "@lib/repeatingSetMapping";
import { setFormCurrency } from "@gcforms/finance";
import type { RepeatingSetTarget } from "@lib/repeatingSetMapping";

export { resolveManagedData } from "@lib/managedData";
export type { ManagedDataItem, ManagedDataSetInfo, ManagedDataSource } from "@lib/managedData";
export type { RepeatingSetTarget } from "@lib/repeatingSetMapping";

export type Locale = "en" | "fr";

export interface MountOptions {
  container: HTMLElement;
  mode: Mode;
  locale: Locale;
  /** Parsed GC Forms template, or undefined to start from the default empty form. */
  template: Json | undefined;
  onTemplateChange: (templateJson: string) => void;
  onSubmit: (answers: Json) => void;
  /**
   * Called when the maker presses Save draft, with the template to keep: the host saves its
   * record and resolves to nothing, or to a message saying why it could not. Without it, Save
   * draft only marks the edits as kept (they are written through onTemplateChange as made).
   */
  onSave?: (templateJson: string) => Promise<string | undefined>;
  onClose?: () => void;
  /** Submission mode: the answers to show in the form, read-only. */
  answers?: Json;
  /**
   * GC Forms managed data sources to add, for this mount, to the built-in lists. The host
   * decides per context: what a maker may read in the builder is not what a respondent may
   * read in a web form.
   */
  managedDataSources?: ManagedDataSource[];
  /** Tables a repeating set may map its rows to, offered under its Advanced settings. */
  repeatingSetTargets?: RepeatingSetTarget[];
  /** The record's currency (ISO 4217, "CAD"): a form's amounts are in it. CAD when not given. */
  currency?: string;
}

export interface Mounted {
  /** Writes any pending edit to onTemplateChange immediately. */
  flush: () => void;
  unmount: () => void;
}

class ErrorBoundary extends React.Component<
  React.PropsWithChildren,
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div role="alert" className="m-4 border-2 border-red-700 bg-white p-4">
          <strong>GC Forms could not display this form.</strong>
          <pre className="mt-2 text-sm whitespace-pre-wrap">{this.state.error.message}</pre>
        </div>
      );
    }
    return this.props.children;
  }
}

const clearStoredForm = () => {
  try {
    sessionStorage.removeItem("form-storage");
  } catch {
    // Storage can be unavailable (for example in a sandboxed frame); the store copes without it.
  }
};

export function mount(options: MountOptions): Mounted {
  const { container, mode, locale, template, onTemplateChange, onSubmit, onClose } = options;

  // The upstream store keeps a copy of the form being edited in sessionStorage and prefers it
  // over what it is given. The bound column is the only source of truth here.
  clearStoredForm();

  setHostCallbacks({ onSubmit, onSave: options.onSave });
  // Lists are read as the current user and may have changed since the last mount.
  const sources = options.managedDataSources ?? [];
  clearManagedDataCache();
  sources.forEach(registerManagedDataSource);
  setRepeatingSetTargets(options.repeatingSetTargets);
  // A record works in one currency: amounts that name none are in it.
  try {
    setFormCurrency(options.currency ?? "CAD");
  } catch {
    setFormCurrency("CAD");
  }
  void i18n.changeLanguage(locale);
  navigate(`/${locale}/form-builder/${FORM_ID}/${mode === "player" ? "preview" : "edit"}`);

  let flush = () => undefined as void;
  const root: Root = createRoot(container);
  root.render(
    <ErrorBoundary>
      <App
        mode={mode}
        answers={options.answers}
        locale={locale}
        template={template as FormProperties | undefined}
        onTemplateChange={onTemplateChange}
        onClose={onClose}
        registerFlush={(next) => {
          flush = next;
        }}
      />
    </ErrorBoundary>
  );

  return {
    flush: () => flush(),
    unmount: () => {
      flush();
      root.unmount();
      setHostCallbacks({});
      sources.forEach((source) => unregisterManagedDataSource(source.id));
      setRepeatingSetTargets(undefined);
      clearStoredForm();
    },
  };
}
