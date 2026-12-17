// Keeps a rendered form readable but unchangeable, for the submission view. Unlike a disabled
// fieldset, answers stay focusable, selectable and scrollable (a long answer can be read whole),
// and screen readers hear them as read-only rather than unavailable. Nothing typed or chosen here
// could be saved anyway: the host ignores submissions from this view.
import React, { useEffect, useRef } from "react";

const TEXT_ENTRY = "input:not([type=radio]):not([type=checkbox]):not([type=file]), textarea";
// Controls whose activation changes an answer, adds or removes a row, or opens a picker.
const CHANGERS =
  "input[type=radio], input[type=checkbox], input[type=file], select, button, [role=button], [role=option], [role=combobox], label";
const CHOICE_KEYS = new Set([" ", "Enter", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End"]);

const changer = (target: EventTarget | null) =>
  target instanceof Element ? target.closest(CHANGERS) : null;

export const ReadOnly = ({ children }: React.PropsWithChildren) => {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const apply = () => {
      element.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(TEXT_ENTRY).forEach((input) => {
        if (!input.readOnly) input.readOnly = true;
      });
      element.querySelectorAll(CHANGERS).forEach((control) => {
        if (control.tagName === "LABEL") return;
        if (control.getAttribute("aria-disabled") !== "true") control.setAttribute("aria-disabled", "true");
      });
    };
    apply();
    // Questions appear as conditional rules and managed lists settle.
    const observer = new MutationObserver(apply);
    observer.observe(element, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);

  const block = (event: React.SyntheticEvent) => {
    if (changer(event.target)) {
      event.preventDefault();
      event.stopPropagation();
    }
  };

  return (
    <div
      ref={root}
      data-testid="submission"
      onClickCapture={block}
      onMouseDownCapture={(event) => {
        // A select opens on mouse down.
        if (event.target instanceof Element && event.target.closest("select")) event.preventDefault();
      }}
      onKeyDownCapture={(event) => {
        const target = event.target as Element;
        const inText = target.matches?.(TEXT_ENTRY) && !target.matches("[role=combobox]");
        // Text answers: reading keys only (typing is already refused); Enter would submit.
        if (inText ? event.key === "Enter" : changer(target) && CHOICE_KEYS.has(event.key)) {
          event.preventDefault();
          event.stopPropagation();
        }
      }}
      onSubmitCapture={(event) => {
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      {/* A submission's rows are as given: no adding or removing them. */}
      <style>
        {`[data-testid="submission"] [data-testid^="add-row-button"],
          [data-testid="submission"] [data-testid^="delete-row-button"],
          [data-testid="submission"] [data-testid^="financial-table-"] [data-testid="add-row"],
          [data-testid="submission"] [data-testid^="financial-table-"] [data-testid^="remove-row-"] { display: none !important; }`}
      </style>
      {children}
    </div>
  );
};
