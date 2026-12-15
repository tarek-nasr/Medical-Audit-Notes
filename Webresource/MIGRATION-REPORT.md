# Web resource migration report — Medical Audit Notes

Generated: 2026-12-08 · Source: Power Apps Code App · Output: `Webresource/index.html` (1,155 KB, single file)

## Result
✅ **Ready to upload.** Everything was transferred. The app uses only the Microsoft Dataverse connector, and every operation it calls has a Web API equivalent.

## How to upload
1. Open **Solutions → your solution → New → More → Web resource** in **https://org319b4ea9.crm4.dynamics.com** (see below for why this environment).
2. Display name: `Medical Audit Notes`. Name: e.g. `cpg_/medicalauditnotes/index.html` (any name that ends in `.html`).
3. Type: **Webpage (HTML)**. Upload `Webresource/index.html`. Save, then **Publish**.
4. Open it directly at `https://org319b4ea9.crm4.dynamics.com/WebResources/cpg_/medicalauditnotes/index.html`, or add it to a model-driven app's site map (Subarea → Web resource).

## Cross-environment calls
The Code App runs in environment `cd78a59b-…` (org998df960), but reads and writes all of its data in **https://org319b4ea9.crm4.dynamics.com**. `src/dataverse/crossEnv.ts` sends every table operation through the Dataverse connector's `…WithOrganization` operations, at 6 call sites:

- `ListRecordsWithOrganization`: list pages, and FetchXML `distinct` queries for the filter dropdowns
- `GetItemWithOrganization`, `CreateRecordWithOrganization`, `UpdateRecordWithOrganization`, `DeleteRecordWithOrganization`

In the web resource these operations call the Dataverse Web API (`/api/data/v9.2/…`) of **the environment that hosts the web resource**, using the signed-in user's session. The `organization` argument (`DATA_ORG_URL`) is ignored, so no call leaves the hosting environment.

> **Upload the web resource into https://org319b4ea9.crm4.dynamics.com**, because that is where the app's data lives.
> Uploading it into the Code App's home environment (org998df960) or any other environment makes the app read and write that environment's tables instead.

Redirected at build time: **nothing**. `crossEnv.ts` holds more than configuration: it also contains the CRUD wrapper, multi-select conversion and paging logic. Its only org value, `DATA_ORG_URL`, is used only as the `organization` argument of the operations above, and the data shim already ignores that argument. The module therefore builds unchanged and keeps working.

Logic in `crossEnv.ts` that still applies, unchanged:
- **Multi-select choices**: arrays are still sent as `"1,2"` strings and converted back on read. The Web API expects that format.
- **Paging**: the Web API returns a plain Dataverse `@odata.nextLink`. `extractSkipToken` already handles that ("a flat Dataverse nextLink is handled too").
- **Formatted values**: the shim forwards the app's `Prefer: odata.include-annotations=…` header, so lookup names and choice labels ("Audited by", owner and auditor names) still arrive.
- **`odata.maxpagesize`**: forwarded through `Prefer` unchanged.

## What was converted
| Code App piece | In the web resource |
|---|---|
| `@microsoft/power-apps/data`: generated table services and Dataverse connector (incl. `…WithOrganization`) | Dataverse Web API, same environment, the user's session |
| `@microsoft/power-apps/app` `getContext()` (used by `src/hooks/useCurrentUser.ts`, header name and title) | `WhoAmI` + `systemusers` lookup (fullName, objectId, UPN). The hook's own `systemusers` query for `title` still runs. |
| `@microsoft/power-apps/data/metadata/dataverse` (generated services) | Type-only import, removed at build. The app never calls `getMetadata`. |
| `public/vite.svg` favicon | Inlined as a data URI |

## Could not transfer
Nothing. Every feature was transferred.

## Behaviour differences to check
- **Security roles now apply directly.** The Code App acted through a Dataverse connection. The web resource acts as the signed-in user in org319b4ea9. Each auditor needs a security role there with the required privileges on every table the app uses: the `cpg_*` audit, lost-opportunity, overuse, CLV, TTP, risk-factor, and lookup tables, plus `ipd_patients`, `ipd_visits`, `crd04_specialtieses`, `systemusers`, `businessunits` and `roles`. For audit tables that means read/create/write/delete, as the app needs.
- **Excel export** (`XLSX.writeFile` in `src/components/*/export*Excel.ts`) triggers a browser download. This works when the web resource is opened directly. Inside a model-driven app it runs in an iframe, so test once that the download goes through.
- **Speed.** Calls are now same-origin, without the connector hop, so lists and filter dropdowns should load faster. Any timeouts or comments about cross-environment latency stay in the source but no longer apply.
- **`appId` / app settings**: not used by the app, nothing to do.
- **Query parameters**: none used. If you add any later, web resources only receive them through `?data=…`.
- **Size**: 1.15 MB, well below the default 5 MB web resource limit.

## Files written
Everything is in one folder, `Webresource/`:
- `Webresource/index.html`: the web resource (upload this one file)
- `Webresource/MIGRATION-REPORT.md`: this report
- `Webresource/kit/`: build kit (shims + Vite config). Rebuild any time with `npm run build:webresource`.

Outside the folder only `package.json` changed: a `build:webresource` script and the `vite-plugin-singlefile` dev dependency. The normal `build` script and all app source are unchanged, so the Code App still builds and deploys as before.

## Checks run
- Build: ok, one output file (`Webresource/index.html`, 1,182,562 bytes, 308 KB gzip). No type-check runs in this build.
- Smoke test (headless Chromium, mocked Dataverse at a fake org): rendered **yes**, console errors **0**, page errors **0**, calls to other orgs **0**, external calls **0**, external files referenced **0**. The EGY OPD page loaded with its filter dropdowns (FetchXML distinct queries) and the header showed the user's name and job title.
