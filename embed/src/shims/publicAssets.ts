// GC Forms serves these from /public on its own origin. An embedding page has no such origin, so the
// handful the builder uses are inlined as data URLs (see the loaders in scripts/build-gcforms.mjs).
import addressComplete from "@public/img/address-complete.png";
import dynamicRow from "@public/img/form-builder-dynamic-row.svg";
import arrowDown from "@public/img/form-builder-arrow-down.svg";
import comboArrowDown from "@public/img/arrow-down.svg";
import sigEn from "@public/img/sig-blk-en.svg";
import sigFr from "@public/img/sig-blk-fr.svg";

export const publicAssets: Record<string, string> = {
  "/img/address-complete.png": addressComplete,
  "/img/form-builder-dynamic-row.svg": dynamicRow,
  "/img/form-builder-arrow-down.svg": arrowDown,
  "/img/arrow-down.svg": comboArrowDown,
  "/img/sig-blk-en.svg": sigEn,
  "/img/sig-blk-fr.svg": sigFr,
};

export const publicAsset = (url: string) => publicAssets[url] ?? url;
