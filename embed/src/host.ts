// Bridge between the host page (through index.tsx) and the bundled GC Forms application.
// Only one editor or player surface is active per call, so module-level state is enough.

export type Json = Record<string, unknown>;

export interface HostCallbacks {
  /** Called when the form filler in the preview submits a response. */
  onSubmit?: (answers: Json) => void;
}

let callbacks: HostCallbacks = {};

export const setHostCallbacks = (next: HostCallbacks) => {
  callbacks = next;
};

export const getHostCallbacks = () => callbacks;

/** Id used in place of a database template id. The builder only needs it to be stable. */
export const FORM_ID = "embed";

// The form currently drawn by the preview or player. The upstream submit path only passes the
// form id on, and the reference data values of an answer are looked up against the form itself.
let currentForm: unknown;
export const setCurrentForm = (form: unknown) => {
  currentForm = form;
};
export const getCurrentForm = () => currentForm;
