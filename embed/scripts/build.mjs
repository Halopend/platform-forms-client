// Bundles the GC Forms form builder (a Next.js application) into a self-contained module that
// any web page can mount: dist/app.js (the React application), dist/styles.js (its CSS as a
// string) and dist/index.js (both). Nothing in dist imports anything else.
//
// The application source is read in place from the repository this package lives in. Modules
// that only work on the GC Forms server are swapped for the files in src/shims.
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import esbuild from "esbuild";
import { transformAsync } from "@babel/core";

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const upstream = path.resolve(packageRoot, "..");
const formBuilder = path.join(upstream, "app/(gcforms)/[locale]/(form administration)/form-builder");
const source = path.join(packageRoot, "src");
const shims = path.join(source, "shims");
const work = path.join(packageRoot, ".work");
const dist = path.join(packageRoot, "dist");
const nodeModules = path.join(packageRoot, "node_modules");
const production = !process.argv.includes("--dev");

rmSync(work, { recursive: true, force: true });
mkdirSync(work, { recursive: true });
mkdirSync(dist, { recursive: true });

// ---------------------------------------------------------------------------------------------
// Module resolution
// ---------------------------------------------------------------------------------------------

// Mirrors the "paths" in the upstream tsconfig.json. Order matters: first match wins.
const aliases = [
  ["@lib/", "lib/"],
  ["@formBuilder/", path.relative(upstream, formBuilder) + "/"],
  ["@serverComponents/", "components/serverComponents/"],
  ["@clientComponents/", "components/clientComponents/"],
  ["@i18n/", "i18n/"],
  ["@i18n", "i18n/index.ts"],
  ["@public/", "public/"],
  ["@gcforms/hcaptcha/client", "packages/hcaptcha/src/client/index.ts"],
  ["@root/", ""],
  ["app/", "app/"],
  ["components/", "components/"],
  ["lib/", "lib/"],
];

// Upstream files replaced wholesale, keyed by path relative to the upstream root.
const replacedFiles = {
  "i18n/client.ts": "i18n-client.ts",
  "lib/logger.ts": "logger.ts",
  "lib/hooks/useResponseCache.tsx": "responseCache.ts",
  [path.relative(upstream, formBuilder) + "/actions.ts"]: "formBuilderActions.ts",
  "app/(gcforms)/[locale]/(form filler)/id/[...props]/actions.ts": "formFillerActions.ts",
  "app/(gcforms)/[locale]/(form filler)/id/[...props]/lib/client/fileUploader.ts": "fileUploader.ts",
  "components/clientComponents/forms/AddressComplete/actions.ts": "addressCompleteActions.ts",
};

// Packages replaced wholesale.
const replacedPackages = {
  "next/navigation": "next-navigation.tsx",
  "next/link": "next-link.tsx",
  "next/image": "next-image.tsx",
  "next/dynamic": "next-dynamic.tsx",
  "next-auth/react": "next-auth-react.ts",
  "next-auth": "empty.ts",
  "@hcaptcha/react-hcaptcha": "hcaptcha.tsx",
};

const extensions = ["", ".ts", ".tsx", ".js", ".jsx", ".json", "/index.ts", "/index.tsx", "/index.js"];
const isFile = (file) => existsSync(file) && statSync(file).isFile();
const resolveFile = (base) => {
  for (const extension of extensions) {
    if (isFile(base + extension)) return base + extension;
  }
  return undefined;
};

// Application source only: not this package, and not installed packages. Resolving a package's
// internal imports here would hide its "sideEffects" flag from esbuild and defeat tree shaking.
const isApplicationFile = (file) =>
  file.startsWith(upstream + path.sep) &&
  !file.startsWith(packageRoot + path.sep) &&
  !file.includes(`${path.sep}node_modules${path.sep}`);

const serverOnly = [];
const compiledWithReactCompiler = [];

const upstreamPlugin = {
  name: "gcforms-upstream",
  setup(build) {
    const swap = (file) => {
      const replacement = replacedFiles[path.relative(upstream, file)];
      return replacement ? path.join(shims, replacement) : file;
    };

    build.onResolve({ filter: /.*/ }, (args) => {
      if (args.kind === "entry-point") return undefined;
      const spec = args.path;

      if (replacedPackages[spec]) return { path: path.join(shims, replacedPackages[spec]) };
      if (spec === "@toast/unstyled") {
        return build.resolve("react-toastify/unstyled", { kind: args.kind, resolveDir: packageRoot });
      }

      if (spec.startsWith(".")) {
        const file = resolveFile(path.resolve(args.resolveDir, spec));
        if (file && isApplicationFile(file)) return { path: swap(file) };
        return undefined;
      }

      const workspace = spec.match(/^@gcforms\/([^/]+)(\/.*)?$/);
      for (const [prefix, target] of aliases) {
        if (spec === prefix || (prefix.endsWith("/") && spec.startsWith(prefix))) {
          const rest = prefix.endsWith("/") ? spec.slice(prefix.length) : "";
          const file = resolveFile(path.join(upstream, target + rest).replace(/\/$/, ""));
          if (file) return { path: swap(file) };
        }
      }
      if (workspace) {
        const file = resolveFile(path.join(upstream, "packages", workspace[1], "src" + (workspace[2] ?? "")));
        if (file) return { path: swap(file) };
      }
      return undefined;
    });

    build.onLoad({ filter: /\.tsx?$/ }, async (args) => {
      if (!isApplicationFile(args.path)) return undefined;
      const source = readFileSync(args.path, "utf8");

      // A "use server" module reached here would silently ship server code to the browser.
      if (/^\s*["']use server["']/m.test(source.slice(0, 400))) {
        serverOnly.push(path.relative(upstream, args.path));
        return undefined;
      }

      // Upstream runs the React Compiler in annotation mode (next.config.ts): components marked
      // "use memo" are written without manual memoisation and loop forever without it.
      if (!/["']use memo["']/.test(source)) return undefined;
      const compiled = await transformAsync(source, {
        filename: args.path,
        babelrc: false,
        configFile: false,
        sourceMaps: false,
        parserOpts: { plugins: ["typescript", "jsx"] },
        plugins: [["babel-plugin-react-compiler", { compilationMode: "annotation", panicThreshold: "all_errors" }]],
      });
      compiledWithReactCompiler.push(path.relative(upstream, args.path));
      return { contents: compiled.code, loader: args.path.endsWith("x") ? "tsx" : "ts" };
    });
  },
};

// ---------------------------------------------------------------------------------------------
// JavaScript
// ---------------------------------------------------------------------------------------------

const result = await esbuild.build({
  entryPoints: [path.join(source, "index.tsx")],
  outfile: path.join(work, "app.js"),
  bundle: true,
  format: "esm",
  platform: "browser",
  target: "es2020",
  jsx: "automatic",
  minify: production,
  sourcemap: false,
  legalComments: "none",
  metafile: true,
  logLevel: "warning",
  // Upstream fr/form-builder.json repeats a key; the last one wins, as it does in the application.
  logOverride: { "duplicate-object-key": "silent" },
  logLimit: 60,
  nodePaths: [nodeModules],
  plugins: [upstreamPlugin],
  loader: { ".png": "dataurl", ".svg": "dataurl", ".woff": "dataurl", ".woff2": "dataurl" },
  define: {
    "process.env.NODE_ENV": JSON.stringify(production ? "production" : "development"),
    "process.env.APP_ENV": '"embed"',
    "process.env.NEXT_PUBLIC_APP_ENV": '"embed"',
    "process.env.NEXT_PUBLIC_HCAPTCHA_SITE_KEY": '""',
    "process.env.LOGGER_SUPPRESS_PATTERNS": '""',
    "process.env": "{}",
    global: "globalThis",
  },
});

if (serverOnly.length > 0) {
  console.error("Server-only upstream modules were bundled. Add a shim for:\n  " + serverOnly.join("\n  "));
  process.exit(1);
}

writeFileSync(path.join(work, "meta.json"), JSON.stringify(result.metafile));

// ---------------------------------------------------------------------------------------------
// CSS
// ---------------------------------------------------------------------------------------------

const run = (bin, args) => {
  const outcome = spawnSync(path.join(nodeModules, ".bin", bin), args, { cwd: packageRoot, stdio: "inherit" });
  if (outcome.status !== 0) {
    console.error(`${bin} failed`);
    process.exit(1);
  }
};

// @gcforms/core ships Sass that the application's Tailwind build consumes as CSS.
const coreStyles = path.join(upstream, "packages/core/src/styles");
for (const entry of ["forms", "header", "gc-header", "typography", "toast"]) {
  run("sass", [
    "--no-source-map",
    "--quiet",
    `--load-path=${nodeModules}`,
    path.join(coreStyles, `${entry}.scss`),
    path.join(work, "core", `${entry}.css`),
  ]);
}

// The upstream stylesheet, with its relative imports pointed at this build's inputs and its
// class scan pointed at the application source plus this package's own shell.
const css = (file) => JSON.stringify(file);
const appCss = readFileSync(path.join(upstream, "styles/app.css"), "utf8")
  .replace(/@import "\.\.\/packages\/core\/styles\/([a-z-]+)\.css";/g, (_, name) => `@import ${css(path.join(work, "core", name + ".css"))};`)
  .replace(/@import "@gcforms\/core\/styles\/([a-z-]+)\.css";/g, (_, name) => `@import ${css(path.join(work, "core", name + ".css"))};`)
  .replace(/@import "\.\/([a-z-]+)\.css";/g, (_, name) => `@import ${css(path.join(upstream, "styles", name + ".css"))};`)
  .replace(/@source "\.\.\/([^"]+)";/g, (_, glob) => `@source ${css(path.join(upstream, glob))};`)
  .replace('@import "tailwindcss";', '@import "tailwindcss" source(none);');

if (/@import "\.\.?\//.test(appCss)) {
  console.error("styles/app.css has a relative import this script does not rewrite.");
  process.exit(1);
}

writeFileSync(
  path.join(work, "tailwind.in.css"),
  `${appCss}\n@source ${css(path.join(upstream, "packages"))};\n@source ${css(source)};\n`
);

run("tailwindcss", ["--input", path.join(work, "tailwind.in.css"), "--output", path.join(work, "tailwind.css"), ...(production ? ["--minify"] : [])]);

// CSS imported from JavaScript (the rich text editor, the logic flow canvas, ...) is emitted by
// esbuild next to app.js.
const componentCssFile = path.join(work, "app.css");
const componentCss = existsSync(componentCssFile) ? readFileSync(componentCssFile, "utf8") : "";

// The application's styles point at files served from the GC Forms origin. Inline them; an
// embedding page has no such origin.
const mime = {
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff": "font/woff",
  ".ttf": "font/ttf",
  ".eot": "application/vnd.ms-fontobject",
};
const missingAssets = new Set();
const inlineAssets = (source) =>
  source.replace(/url\(\s*["']?(?!data:)([^"')]+)["']?\s*\)/g, (match, url) => {
    const asset = url.match(/(?:^|\/)(img|fonts)\/([\w./-]+?)(#[\w-]*)?$/);
    const file = asset && path.join(upstream, "public", asset[1], asset[2]);
    if (!file || !isFile(file) || !mime[path.extname(file)]) {
      missingAssets.add(url);
      return match;
    }
    return `url("data:${mime[path.extname(file)]};base64,${readFileSync(file).toString("base64")}")`;
  });

const stylesheet = inlineAssets(readFileSync(path.join(work, "tailwind.css"), "utf8") + "\n" + componentCss);
if (missingAssets.size > 0) {
  console.warn("Stylesheet URLs left as-is (they will not load inside the control):\n  " + [...missingAssets].join("\n  "));
}

// ---------------------------------------------------------------------------------------------
// Output
// ---------------------------------------------------------------------------------------------

const banner = "/* Generated by embed/scripts/build.mjs. Do not edit. */\n/* eslint-disable */\n";
writeFileSync(path.join(dist, "app.js"), banner + readFileSync(path.join(work, "app.js"), "utf8"));
writeFileSync(path.join(dist, "styles.js"), `${banner}export const css = ${JSON.stringify(stylesheet)};\n`);
writeFileSync(path.join(dist, "styles.d.ts"), "export declare const css: string;\n");
writeFileSync(
  path.join(dist, "app.d.ts"),
  `export type Json = Record<string, unknown>;
export type Locale = "en" | "fr";
export type Mode = "builder" | "player" | "submission";
export interface ManagedDataItem { en: string; fr: string; value?: string }
export type ManagedDataSelection = "single" | "multiple";
export type ManagedDataDisplay = "auto" | "dropdown" | "list" | "search";
export interface ManagedDataSetInfo {
  key: string;
  en: string;
  fr: string;
  /** What a new question for this data set starts with; the maker can change both. */
  selection?: ManagedDataSelection;
  display?: ManagedDataDisplay;
}
export interface ManagedDataSource {
  id: string;
  en: string;
  fr: string;
  listDataSets(): ManagedDataSetInfo[] | Promise<ManagedDataSetInfo[]>;
  load(key: string): ManagedDataItem[] | Promise<ManagedDataItem[]>;
}
/** A table a repeating set may map its rows to; ref is "<sourceId>:<key>". */
export interface RepeatingSetTarget { ref: string; en: string; fr: string }
/** Copy of a template with every managed data reference replaced by its options. */
export declare function resolveManagedData<T extends { elements?: unknown }>(form: T): Promise<T>;
export interface MountOptions {
  container: HTMLElement;
  mode: Mode;
  locale: Locale;
  template: Json | undefined;
  onTemplateChange: (templateJson: string) => void;
  onSubmit: (answers: Json) => void;
  /** Save draft pressed: the host saves its record; resolves to nothing, or to why it could not. */
  onSave?: (templateJson: string) => Promise<string | undefined>;
  onClose?: () => void;
  /** Submission mode: the answers to show in the form, read-only. */
  answers?: Json;
  managedDataSources?: ManagedDataSource[];
  /** Tables a repeating set may map its rows to, offered under its Advanced settings. */
  repeatingSetTargets?: RepeatingSetTarget[];
  /** The record's currency (ISO 4217, "CAD"): a form's amounts are in it. CAD when not given. */
  currency?: string;
}
export interface Mounted {
  flush: () => void;
  unmount: () => void;
}
export declare function mount(options: MountOptions): Mounted;
`
);

writeFileSync(path.join(dist, "index.js"), `${banner}export * from "./app.js";\nexport { css } from "./styles.js";\n`);
writeFileSync(path.join(dist, "index.d.ts"), 'export * from "./app";\nexport { css } from "./styles";\n');

const kb = (file) => (statSync(file).size / 1024).toFixed(0) + " kB";
const inputs = Object.keys(result.metafile.inputs);
console.log(
  `embed: ${inputs.filter((input) => isApplicationFile(path.resolve(packageRoot, input))).length} application modules ` +
    `(${compiledWithReactCompiler.length} through the React Compiler), ` +
    `app.js ${kb(path.join(dist, "app.js"))}, styles.js ${kb(path.join(dist, "styles.js"))}`
);
