// Bridge between the host page (through index.tsx) and the bundled GC Forms application.
// Only one editor or player surface is active per call, so module-level state is enough.

export type Json = Record<string, unknown>;

export interface HostCallbacks {
  /** Called when the form filler in the preview submits a response. */
  onSubmit?: (answers: Json) => void;
  /**
   * Called when the maker presses Save draft, with the template to keep. The host saves its
   * record; it resolves to nothing when saved, or to a message saying why it was not.
   */
  onSave?: (templateJson: string) => Promise<string | undefined>;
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

// Upstream saves a draft both when the maker presses Save draft and on its own (for example when
// leaving the editor). Only a press should save the host's record, so the press is noted here
// (see App.tsx) and taken by the save that follows it.
// A press counts for a few seconds: a press upstream ignores (it skips saves in its first two
// seconds) must not make a later save of its own count as one.
const PRESS_LIFETIME_MS = 5000;
let pressedAt = 0;
export const requestSave = () => {
  pressedAt = Date.now();
};
export const takeSaveRequest = () => {
  const requested = Date.now() - pressedAt < PRESS_LIFETIME_MS;
  pressedAt = 0;
  return requested;
};
