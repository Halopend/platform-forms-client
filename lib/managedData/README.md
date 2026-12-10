# Forms Managed Data

Managed data lets a choice element (currently the searchable list, `combobox`) take its options
from a data set maintained outside the form. The element stores references in `managedChoices`;
the options are looked up when the form is rendered.

## Data sources

A data source (`types.ts`, `ManagedDataSource`) lists the data sets it offers and loads one by
key. Sources are registered with `registerManagedDataSource`; a reference names a source and a
data set as `"<sourceId>:<key>"`. References without a prefix belong to the built-in `gcforms`
source, so templates written before sources existed keep working unchanged.

| Source | File | Loading |
| --- | --- | --- |
| `gcforms` (built in, always registered) | `sources/gcforms.ts` | synchronous |
| any in-memory list | `sources/static.ts` (`createStaticManagedDataSource`) | synchronous |
| a JSON endpoint | `sources/http.ts` (`createHttpManagedDataSource`) | asynchronous |

To add a kind of source, implement `ManagedDataSource` and register an instance where the
application starts (or where the form is rendered, for sources that depend on the signed-in
user). Synchronous sources render on the server and on first paint. Asynchronous ones are loaded
by `useManagedData` before the form is drawn; until then, and if loading fails, the element has
no options from that data set.

The registry caches each loaded data set for the life of the module. On the server that is
shared by every request, so register sources whose answers depend on the user in the browser
only, and call `clearManagedDataCache` when their data should be fetched again.

`resolveManagedData(form)` returns a copy of a form with every reference replaced by the options
it resolves to, for renderers that cannot reach the sources.

The template schema accepts the built-in keys and any `"<sourceId>:<key>"` reference. Whether the
source exists is only known at runtime, where an unknown source or data set is reported as a
load failure.

## Updating the built-in organizations list

To update the organizations list:

- navigate to https://github.com/cds-snc/gc-organisations and open the [All list](https://github.com/cds-snc/gc-organisations/blob/main/data/all.json)
- copy+paste the all list into `./data/organizations.json`
- format the JSON in the updated `./data/organizations.json` for a cleaner diff
