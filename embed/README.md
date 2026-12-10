# @gcforms/embed

The GC Forms form builder and form filler, bundled as one self-contained module that any web
page can mount. It exists for hosts that cannot run the Next.js application, such as a Power
Apps component.

```ts
import { mount, css } from "@gcforms/embed";

const style = document.createElement("style");
style.textContent = css;
document.head.appendChild(style);

const app = mount({
  container,                       // an element the builder may fill
  mode: "builder",                 // or "player" to fill the form in
  locale: "en",                    // or "fr"
  template,                        // GC Forms template JSON, or undefined for a new form
  onTemplateChange: (json) => {},  // called shortly after each edit, and on flush()
  onSubmit: (answers) => {},       // "player" mode: the submitted answers
  onClose: () => {},
  managedDataSources: [],          // extra lib/managedData sources for this mount
});

app.flush();    // write any pending edit now
app.unmount();
```

The stylesheet restyles `html`, `body` and bare elements, and dialogs render at the top of the
document, so give the builder the whole window while it is open and remove the stylesheet when
it closes.

## What is in it

The builder's Edit, Translate, Branching and Test screens, and the form filler. Parts of
GC Forms that need its server are left out or stubbed: publishing, settings, responses, sharing,
sign-in, address lookup, file upload storage, hCaptcha and the saved-progress cache.

## How it is built

`scripts/build.mjs` bundles the application source of this repository in place. Nothing is
copied.

- `src/index.tsx`: the public `mount` function.
- `src/App.tsx`, `src/PreviewScreen.tsx`: stand in for the application's layout and pages.
- `src/shims/`: replace the modules that need Next.js or the GC Forms server.

This folder is deliberately outside the Yarn workspaces of the application. It has its own
`package.json` and is installed with npm, so building it does not require installing the
application:

```sh
cd embed
npm ci --legacy-peer-deps
npm run build        # writes dist/
```

Library versions in `package.json` are copied from the application's `package.json` and must
be kept in step with it. Everything is bundled, so a consumer of `dist/` installs nothing.

The build fails when a server-only (`"use server"`) module becomes reachable from the builder;
add a shim for it. It also fails when `styles/app.css` gains an import it does not rewrite.
