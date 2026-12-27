# Ring Studio contributor guide

Applies throughout this repository. The owner handles GitHub pushes. Keep changes local unless the owner explicitly requests otherwise. A push to `main` triggers a production deployment.

This is an independent West Point Class of 2028 design preview and catalog estimator. Rendering, pricing, uploads and saves run in the browser. Preserve static hosting, local privacy and the ability to edit, price and save a design when WebGL 2 is unavailable.

## Start here

- [README](README.md) covers the product, modeling assumptions and source map. The [original plan](docs/West-Point-2028-Plan.md) provides historical context. Check current code and tests before following an early design proposal.
- [Price register](docs/Price-register.md) records catalog pages, unusual printed values and unresolved charges. [Pages guide](docs/GitHub-Pages.md) covers publishing and rollback.
- Use Node 26 to match CI. Run `npm ci` on a fresh checkout and `npm run dev` for Vite at `http://127.0.0.1:5175/`. Run commands from the repository root.
- Use strict TypeScript and ESM. In modules imported directly by Node tests, use explicit `.ts` extensions on relative runtime imports and `import type` for types. Keep catalog logic independent of React, DOM and Three.js.
- Follow `.prettierrc` with single quotes, no semicolons and a 105-column print width. Format changed files with `npx prettier --write <files>`. The repository-wide format command also rewrites unrelated files.

## Trace a design change

1. Start with `Design`, `choices`, `initial` and `normalize` in `src/catalog.ts`. Use `selectStone` for stone transitions. Enforce compatibility in the domain layer so restored designs and shared links follow the same rules as the controls. Check that removed options also lose their charges.
2. Follow `change`, `apply` and `travel` in `src/main.tsx` and the undo rules in `src/history.ts`. `OptionsPanel.tsx` groups the ring controls into steps. Editors live in `StonePicker.tsx`, `TopControls.tsx`, `SettingControls.tsx`, `PersonalizationControls.tsx` and `GiftControls.tsx`. Accessory and additional-ring drafts affect the preview estimate before Add or Update commits them. Back must discard drafts. Additional rings cannot contain nested orders.
3. For a new field, add it to `describe` and the row order in `src/describe.ts` so the order summary, comparison and Review step show it. `ReviewStep.tsx` lists which rows belong to Ring and Details, and treats every other row as Stone. Also check pricing, URL parsing and serialization, private storage, history comparison, viewer rebuild conditions and swatch generation. Test switching away from the option as well as selecting it.
4. The open step is screen state in `main.tsx`. Keep it out of the design, URL, saved data and Back history. Every step stays mounted so uploads and open sections survive a change of step. Additional rings have no Review.
5. Keep keyboard and touch alternatives for 3D actions. Check component CSS alongside `src/style.css` and the last-loaded `src/mobile.css`. `useMobileViewport.ts` handles the software keyboard. Keep the active input reachable, and check the price and save controls in both orientations.

## Price estimates

- Use whole USD amounts and retain page references on estimate lines. Size-indexed stone prices follow Large, Medium, Miniature order. Check `stones.ts`, `extras.ts`, `clusterPrices.ts`, `panels.ts`, `personalization.ts` and `gifts.ts` for option-specific rules.
- Use `ringLines`, `lineItems` and `estimate` in `src/catalog.ts` for totals. Zero means included. A `null` amount requires a quote, contributes nothing to the known subtotal and makes the total `null`. Preserve unresolved entries and unusual printed amounts until supported by a source.
- Stone tiles use `src/stonePrices.ts` to show the net change to the ring. A stone with an unknown price must never read as free or unchanged.
- Verify the base price after changing a stone. The default costs $3,490. Light amethyst requires an open back, so its $40 addition applies to $3,110 and yields $3,150. Check quantities, pair pricing and included centers for duplicate charges.
- `src/guide.ts` summarizes catalog guidance and hardness. Record its sources in the price register and never fill in values the catalog omits. For price corrections, record the evidence in the price register and update the relevant independent fixtures in `tests/*.test.mjs`. Keep expected values independent of the implementation tables.

## Sharing and storage

- Preserve existing `#v1` migration and the ordered `#v2` format in `serialize` and `parseDesign`. Validate incoming fragments, keep IDs stable and recompute prices from local tables. Test malformed links and round trips including gifts and additional rings.
- Keep design names, fit notes, inscriptions, accessory engraving, artwork and photos out of public URLs. Ring-top initials require explicit opt-in. Preserve treatment flags and redacted letter counts where they affect pricing. Both copy and native share should use the same filtered link.
- `src/storage.ts` stores designs in IndexedDB (`usma28-studio`, store `designs`). Pair changes to `privateFields` with `restoreDesign` and check `differentPrivateFields` in `src/history.ts`. Verify private data survives local reopening and stays absent in a second browser profile.
- `src/drafts.ts` keeps unfinished work in a separate database (`usma28-draft`). Do not raise the version of `usma28-studio` for drafts, because an earlier release could no longer open it after a rollback. Each tab owns its draft, and every change reads and writes in one transaction. Opening a link, a saved design or an earlier draft must leave unsaved work recoverable, including from a second tab.
- Saving stamps the saved design's ID on every undo step of the same ring. **Update** must never target a different ring after undo. Rename in one transaction without rebuilding the row, so private fields stay as stored.
- The order summary can leave out personal details. The band is visible in the overview, so `sheet` in `viewer.ts` hides the inscription in every image, and images are dropped when the ring top carries letters or artwork. Check the images as well as the text after changing either.
- `useBackLayers.ts` adds one history entry per open panel. Entries from the same visit can hold an older design, so rewrite their URL on `popstate` and keep the equality check at the start of the `hashchange` listener in `main.tsx`. Entries from an earlier link keep their own URL. Without these rules, Back reloads the public version and loses private text. Preserve `history.state` when replacing the URL.
- Keep upload validation and processing local in `src/artwork.ts`. Retain only the processed stencil or cropped frame insert. Use synthetic inputs in tests. Avoid committing personal uploads, original catalog photos or private exports.

## Rendering and assets

- In `src/model/`, `body.ts` defines millimeter geometry with Y through the crown and Z through the finger opening. `fit.ts` adapts the 12 × 10 mm master seat. The fixed 19 mm bore is for comparison. Finger size notes have no geometry effect.
- Preserve the straight T crossbars and curled stems in `bezel.ts`. Check Class (+X) and Academy (−X) separately in `relief.ts`, especially the Academy eagle and helmet. Keep worker and fallback calculations aligned through `dieDetail.ts`.
- `viewer.ts` owns camera, update, thumbnails, export and disposal. Include new visual inputs in the relevant rebuild checks. Preserve lazy loading of specialty settings and accessories, stale-update protection and rendering on demand. Release replaced GPU resources. Check that touch motion returns to full detail and keyboard entry preserves usable thumbnails.
- Inspect the interactive view and 1600 × 1600 export after visual changes. Check all six angles, an alternate size and different lighting. Review settings against the host stone and bezel for clipping.

Regenerate only affected assets and commit the resulting derivatives. Install Playwright Chromium and start the Vite **dev** server on port 5175 for generators that import source modules. The preview server serves compiled files.

| Change | Run from the repository root |
| --- | --- |
| Stone order, cuts or gem appearance | `node scripts/swatches.mjs` regenerates both full and starter atlases. Keep the three onyx cuts first. |
| Cluster, panel or accessory previews | Run the relevant `node scripts/cluster-swatches.mjs`, `node scripts/panel-swatches.mjs` or `node scripts/gift-swatches.mjs`. |
| Academy contours | Run `node scripts/academy-die.mjs` to generate the Academy PNG, then follow the elevation step below. |
| Either elevation PNG master | Run `node scripts/mobile-assets.mjs` with `cwebp` installed. It checks lossless WebP pixel parity. Refresh affected gift swatches and the poster. |
| Logo or browser icons | `node scripts/crest.mjs <crest.jpg>` with the owner's 1206 × 1723 JPEG, which stays out of Git. Every image shows only the 28 and its chain. Add a second path to save a large copy for inspection. |
| Default ring, framing or lighting | `node scripts/poster.mjs` renders the starting image and the link preview. Also refresh the finish pictures. |
| Finish appearance | `node scripts/finish-swatches.mjs` pictures the four yellow and two white finishes. Keep the order in `FinishTiles.tsx`. |

## Verify and release

- For code changes run `npm test` and `npm run build` (type check and Vite build). These are the CI checks. Run a focused suite with, for example, `node --test tests/prices.test.mjs`.
- For UI, model, persistence or deployment changes install browsers once with `npx playwright install chromium webkit`. After building, run `npm run preview` and use a second terminal for the following checks. The explicit URL matters because the browser suite defaults to dev and the mobile suite defaults to preview.

```sh
BASE_URL=http://127.0.0.1:4175/ npm run test:browser
BASE_URL=http://127.0.0.1:4175/ npm run test:mobile
```

- `tests/decisions-browser.mjs` runs as part of both commands, in Chromium and WebKit. Use `ONLY=<pattern>` for selected checks and `ENGINE=webkit` for Safari's engine. Use `openStep` and `choose` from `tests/steps.mjs` to reach a control inside a step. Name a check with `3D` when it needs the renderer. Those run one at a time because they render in software.
- After changing the order summary, print the default ring and an order with many accessories to PDF and inspect every page.
- For loading, asset or hosting changes run `npm run check:pages` after building. It starts its own nested-path loopback server, checks deferred assets and replays 1,500 visits. Budgets are 3 MB for the site, 1.85 MB raw and 1 MB with text compressed for the initial view. Report local simulations separately from live traffic or physical-device testing.
- The public project path is `/class-ring-designer/` even though the package is named `class-ring-visualizer`. Keep Vite's relative base and use imported or relative asset URLs. `.github/workflows/pages.yml` publishes only `dist/`. Serving the checkout root exposes the uncompiled `/src/main.tsx` entry and produces a blank page.
- Keep `public/.nojekyll`, font licenses and generated third-party notices in the release. Leave `dist/`, `work/`, dependencies and the optional `npm run package:pages` ZIP out of Git.
