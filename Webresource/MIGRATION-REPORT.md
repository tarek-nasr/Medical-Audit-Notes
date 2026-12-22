# Web resource migration report — Medical Audit Notes

Generated: 2026-12-22 · Version 1.0.3 · Source: Power Apps Code App · Output: `Webresource/index.html` (1,205 KB, single file)

## Result
✅ **Ready to upload.** Everything was transferred. The app uses only the Microsoft Dataverse connector, and every operation it calls has a Web API equivalent.

## How to upload
1. Open **https://org319b4ea9.crm4.dynamics.com** (environment `9ce6fb09-5b63-e9f4-9185-b707b4b3425e`), then **Solutions → your solution → New → More → Web resource**.
2. Display name: `Medical Audit Notes`. Name: e.g. `cpg_/medicalauditnotes/index.html` (any name ending in `.html`).
3. Type: **Webpage (HTML)**. Upload `Webresource/index.html`. Save, then **Publish**. If a web resource with that name already exists from the earlier upload, open it, upload the new file over it, then Save and Publish.
4. Open it directly at `https://org319b4ea9.crm4.dynamics.com/WebResources/cpg_/medicalauditnotes/index.html`, or add it to a model-driven app's site map (Subarea → Web resource).

The web resource reads and writes the tables of the environment it is uploaded to. The app's data lives in org319b4ea9, the same environment the Code App now runs in, so upload it there.

## Cross-environment calls
No cross-environment calls were found; nothing was changed for this.

Since 2026-12-15 the Code App itself runs in the same environment as its data. `src/dataverse/table.ts` uses the Dataverse connector's current-environment operations (`ListRecords`, `GetItem`, `CreateRecord`, `UpdateRecord`, `DeleteRecord`), with no organization URL. The build therefore redirects nothing: `FILE_REDIRECTS` in `Webresource/kit/vite.webresource.config.ts` is empty.

Logic in `src/dataverse/table.ts` that the web resource uses unchanged:
- **Multi-select choices**: arrays are sent as `"1,2"` strings and converted back on read, the format the Web API expects.
- **Paging**: `extractSkipToken` reads the `$skiptoken` from the plain Dataverse `@odata.nextLink`.
- **Formatted values**: the `Prefer: odata.include-annotations=…` header is forwarded, so lookup names and choice labels (owner, auditor, "Audited by") still arrive.
- **`$expand` and FetchXML `distinct`** (filter dropdowns): passed through to the Web API as-is.

## What was converted
| Code App piece | In the web resource |
|---|---|
| `@microsoft/power-apps/data`: generated table services and Dataverse connector operations | Dataverse Web API (`/api/data/v9.2/…`), same environment, the user's session |
| `@microsoft/power-apps/app` `getContext()` (used by `src/hooks/useCurrentUser.ts` for the header name and title) | `WhoAmI` + `systemusers` lookup (fullName, objectId, UPN). The hook's own `systemusers` query for `title` still runs. |
| `@microsoft/power-apps/data/metadata/dataverse` (generated services) | Type-only import, removed at build. The app never calls `getMetadata`. |

## Could not transfer
Nothing. Every feature was transferred.

## Behaviour differences to check
- **New look (1.0.2)**: the app now uses the Synapse design system (teal, Urbanist font, slate tables). The Urbanist font is inlined in `index.html`, so no external font request is made. It covers Latin characters; Arabic text uses the system font.
- **New clinical finding columns**: the IPD, EGY ER and KSA ER audit forms now read and write `cpg_correctiveactionstatus` and `cpg_preventiveactionstatus` on `cpg_clinicalfinding`. Both columns must exist in org319b4ea9 before this version is uploaded, or loading and saving clinical findings will fail.
- **Security roles now apply directly.** The Code App acts through a Dataverse connection; the web resource acts as the signed-in user in org319b4ea9. Each auditor needs a security role there with the required privileges on every table the app uses: the `cpg_*` audit, lost-opportunity, overuse, CLV, TTP, risk-factor and lookup tables, plus `ipd_patients`, `ipd_visits`, `crd04_specialtieses`, `systemusers`, `businessunits` and `roles`. For the audit tables that means read/create/write/delete, as the app needs.
- **Excel export** (`XLSX.writeFile` in `src/components/*/export*Excel.ts`) triggers a browser download. This works when the web resource is opened directly. Inside a model-driven app it runs in an iframe, so test once that the download goes through.
- **Default list filters**: EGY OPD, KSA OPD, EGY ER and KSA ER now show all active records (`statecode eq 0`) with no extra hidden condition, the same as the Code App.
- **`appId` / app settings**: not used by the app, nothing to do.
- **Query parameters**: none used. If you add any later, web resources only receive them through `?data=…`.
- **Size**: 1.2 MB, well below the default 5 MB web resource limit.

## Files written
Everything is in one folder, `Webresource/`:
- `Webresource/index.html` — the web resource (upload this one file)
- `Webresource/MIGRATION-REPORT.md` — this report
- `Webresource/kit/` — build kit (shims + Vite config). Rebuild any time with `npm run build:webresource`.
- `Webresource/version.json` — the version shown at the bottom of the sidebar. Every `npm run build:webresource` adds 1 to the last number (`bumpVersion()` in `kit/vite.webresource.config.ts`); edit the file by hand to change the first two. The Code App build only reads it.

Outside the folder only `package.json` changed: the `build:webresource` script and the `vite-plugin-singlefile` dev dependency. The normal `build` script and all app source are unchanged by this build, so the Code App still builds and deploys as before.

## Checks run
- Build: ok, one output file (`Webresource/index.html`, 1,234,230 bytes, 339 KB gzip), version bumped 1.0.2 → 1.0.3. Includes the filter dropdown layering fix (`.oa-card:has(.oa-ms.open, .oa-lu.open)` in `src/styles/opd-audit.css`). No type-check runs in this build; `tsc` on the source passed separately.
- Smoke test (headless Chromium, mocked Dataverse at a fake org, no sample rows): rendered **yes**, console errors **0**, page errors **0**, calls to other orgs **0**, external calls **0**, external files referenced **0**. The EGY OPD page rendered with the Synapse styling, and the sidebar showed "Version 1.0.3".
