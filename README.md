# West Point · Class of 2028 Ring Studio

An independent, interactive 3D preview based on the Herff Jones Class of 2028 printed catalog and the supplied crest and Academy-side reference photographs. Designs and estimates run in the browser. The site accepts no orders or payments.

## Run locally

The working copy already has its dependencies installed. For a new checkout, install Node 24 or newer and run `npm ci` first.

```sh
npm run dev
```

Open [the local studio](http://127.0.0.1:5175/) in a browser with WebGL 2. The development server binds to loopback. Stop it with Control-C.

- Drag, pinch, scroll or use the arrow and plus/minus keys with the canvas focused. Choose **Top** for the bezel or **Class** for the Class of 2028 relief. Escape exits full screen. The camera icon exports a transparent 1600 × 1600 PNG.
- Ring options are grouped into four steps. **Ring** holds the family, size, metal, purity and finish. **Stone** holds the stone or top, special settings and dividers. **Details** holds the back, palmside, inside engraving and finger size note. **Review** lists every choice and what to ask at the order session. Open them in any order.
- **Browse stones** in the Stone step searches by name, month or family. Each tile shows how that stone changes the price of the ring, including a change of back. Select a stone to preview it, then **Done** to compare cuts or shades. Use the undo and redo arrows to revisit recent changes. Continuous typing in one field counts as one change. The browser's Back button and Escape close the panel in front.
- **Special setting** offers Crown, Royal and eligible gold inlays. **Base dividers** replaces the two stars. The **Cluster** and **Metal top** tabs each replace the single center and its charges.
- **Inside engraving** in the Details step offers Block, Script and Facsimile. Type up to 17 characters per line including spaces. The gold Miniature takes 12 characters total. Use **Inspect engraving** to see the inner palm. The optional finger size note in the same step is private and has no effect on the geometry.
- For a family crest or artwork, choose **Stone → Metal top → Domed gold → Engraving → Family crest or custom design**. For handwriting, choose **Details → Inside engraving → Facsimile**. Use a high-contrast PNG, JPEG or WebP of up to 10 MB. The browser crops the mark and builds a grayscale stencil that follows the curved metal. Confirm artwork requirements with Herff Jones.
- **Accessories** opens 11 gifts plus independent Battle and Miniature rings. Rotate each item, change the lighting, inspect the back, preview a 5 × 7 photo in the frame or open the keepsake box. The live estimate includes the item being previewed. **Add to estimate** or **Update item** keeps it with the main ring. Returning to the list without adding or updating discards that draft. Reopen an item in the list to edit its quantity, material and other options.
- Select the running price to inspect the line items with catalog page numbers. A **Known subtotal** excludes unresolved charges and flags the rows needing confirmation. Estimates exclude tax and shipping. The catalog warns that gold prices can change.
- **Order summary** in the Review step, or in the price breakdown, collects the ring images, choices, accessories, prices, open questions and Herff Jones contact details in one printable page. It includes inscriptions and sizing notes unless you clear **Include personal details**. It is created in the browser and never uploaded. **Catalog guide** summarizes sizing, stone, warranty and ordering advice with page numbers.
- **Save design** stores a name, configuration, estimate and thumbnail in IndexedDB on this device. Saved designs belong to the browser profile and site origin. Clearing site data removes them. Reopening a saved design recalculates prices, and saving it again offers **Update** or **Save as new**. **My designs** can rename, duplicate, delete and compare up to three designs, including the current one. The original files, metadata and filenames are discarded. The stencil and cropped photo stay in the browser.
- Unfinished work is kept automatically in this browser, including inscriptions, sizing notes, artwork and frame images. It returns after a refresh. Opening a link to another design sets it aside, and **Reopen your last design** brings it back. **Reset** deletes the current draft. An accessory or extra ring is kept once added to the estimate.
- **Share** encodes the design in the URL fragment. Names, fit notes, interior inscriptions, accessory engraving and uploads never enter the link. The link retains the selected engraving treatments and any unresolved charges. Ring top initials are omitted unless explicitly included. Domed lettering preserves a letter count so the estimate survives redaction. Downloaded PNGs can show personal details. A localhost link works on the host computer while the server is running. For remote sharing use the published site with the same fragment.

### Using the studio on a phone

Rotate the phone to place the model and editor side by side. In portrait the preview shrinks when browsing stones. Scroll the editing area to reach settings below the fold. Tap the estimate for the breakdown, **Gifts** for accessories and **Saved** for the local library. **Share via device** opens the system share sheet on supported devices and uses the same filtered link as **Copy link**.

During a drag or pinch the viewer reduces its drawing resolution and restores it at rest. The six angle buttons work with a single tap. The default ring image covers the initial 3D setup. If graphics are unavailable, changes, estimates and local saves still work. **Retry 3D** keeps the current design. An entry saved without a working viewer can have no thumbnail.

## What is modeled

The studio supports Large, Medium and Miniature styles, 10K, 14K and 18K yellow or white gold, eligible finishes, open or closed backs, smooth and sculptured palmsides and the Ultrium Battle ring. The finger bore stays fixed at 19 mm for comparison. The 12 × 10, 10 × 8 and 7 × 5 mm measurements are stone seats. This preview cannot determine finger fit.

Pages 7–9 supply **67 center choices and 161 illustrated stone and cut combinations**. The viewer uses cut geometry, internal ray tracing, refraction, absorption, lighting and procedural surface patterns. Sunburst, tiger eye, cat’s eye, star sapphire, opal and the two granite options have dedicated treatments. The picker swatches come from these same meshes. The ring also supports paired divider stones, Crown and Royal insets, three inlay styles, all 16 cluster designs, Compass, Freedom, Polaris, a satin gold dome with Old English lettering and the Large black star sapphire panel.

The raised WEST POINT lettering and 2028 numerals follow the printed bezel. Both T crossbars are straight with scroll-shaped stems. The class shoulder incorporates the supplied crest, including its eagle, swords, USMA banner, motto and the chain around 28. The Academy shoulder uses a separate die with continuous contours for the eagle and helmet, a fluted shield and six engraved ribbons. The Class of 2028 shoulder and the bezel are independent meshes. Original catalog photographs are excluded from the site.

The band profiles, gemstone optics, exact cuts, relief depths, mount dimensions, halo counts, colors and hidden surfaces are visual approximations. Cluster examples show the page 13 colors while the full render uses the chosen center. The white cluster metal has one appearance across karats. Clarity affects the inset price. Domed lettering simulates a recess. The inlay preview supports up to three letters. Font licenses are included in `public/inlay-fonts/`.

### Accessory models

Pages 14–15 include three oval pendant sizes, two crest pendant sizes, a miniature charm, crest and lapel pins, tie tack, tie clip, cufflinks, money clip, wooden box and USMA frame. Each uses its own fittings and a contact shadow rendered from the model. The studio fits the camera to the item. The chain segment, casting depths, hidden hardware, lid and interior dimensions are approximations. The default frame image is an original stylized landscape.

## Reading the estimates

- The default 14K Large yellow gold closed ring with smooth black onyx costs $3,490. Light amethyst switches to the $3,110 open base and adds $40. The result is $3,150. Synthetic Diamond Sunburst on a closed 14K Large ring costs $3,552.
- Page 7 Diamond Faceted and Sunburst cuts add $62 once. Blank Black Spinel Sunburst cells are unavailable. Battle rings use the page 6 inclusive price for onyx, composite granite or a plain synthetic birthstone, previewed smooth. A cadet-supplied genuine center uses a $150 setting fee in place of the center price. Confirm fit, documentation and any additional labor.
- The printed Crown or Royal fee is added once to the chosen inset. The controls use smooth hosts for these mounts. A gold inlay adds $40 once. Dividers are priced as a pair. The broad A300 and A308 previews obscure the dividers and exclude this upgrade.
- The page 12 tables already include a synthetic center. The $221 star sapphire footnote is applied to the marked CZ table. Diamond surrounds with a star sapphire need confirmation. Genuine-center cluster prices are unlisted, so the entire cluster is excluded from the known subtotal. Confirm stone and setting availability with Herff Jones.
- Other quote cases include Large and Medium genuine ruby and emerald, alternate onyx cuts, panel accent charges, custom tops and antique lettering. The Natural rate for the Miniature is unresolved between the $20 accessory and $45 official finish listings. The panel defaults to the body's purity. Confirm availability if choosing a different top purity. The decorative white panel charge is independent of the body color charge.

- One standard inside line is included on Large and Medium official gold rings. The second line, facsimile, Battle and gold Miniature inscriptions and custom artwork require a quote. An engraving preview cannot verify character fit for handwriting.
- All 35 accessory base prices include their respective metal, and cufflinks are priced per pair. The $20 Natural finish applies per selected piece or pair where offered. Sample stones, clusters, settings and three-character accessory engraving require a quote. The pictured pieces use ring styles as a guide to appearance. Confirm actual sizes, availability and finish options before ordering. **Base only** leaves the stone out of the estimate. No ring stone rates or white gold supplements are applied to non-ring items.

See the original [project plan](docs/West-Point-2028-Plan.md) and the [catalog price register](docs/Price-register.md) for the source tables and open pricing questions.

## Source map

| Location | Role |
|---|---|
| src/catalog.ts | Compatibility, normalization, estimate lines, v1 migration and v2 links |
| src/stones.ts, src/extras.ts, src/clusterPrices.ts, src/panels.ts | Catalog options and price tables |
| src/personalization.ts, artwork.ts, gifts.ts | Inscription limits, local raster processing, gift choices and rates |
| src/storage.ts | Local library and recovery of private fields |
| src/drafts.ts, src/history.ts | Automatic private drafts, undo and redo |
| src/stonePrices.ts | Net price change when switching stones |
| src/useBackLayers.ts | Browser Back for open panels |
| src/guide.ts, src/describe.ts | Catalog guidance and hardness, plain-language choices, questions and comparison rows |
| src/LibraryDialog.tsx, SummaryDialog.tsx, CompareDialog.tsx, GuideDialog.tsx, PriceLines.tsx, Dialog.tsx, decisions.css | Saved designs, order summary, comparison, guide and shared dialog parts |
| src/PersonalizationControls.tsx, GiftControls.tsx | Inscription, upload and accessory editors |
| src/main.tsx, src/StonePicker.tsx, src/TopControls.tsx, src/SettingControls.tsx | Configuration dashboard and sharing |
| src/model/body.ts, fit.ts, relief.ts, bezel.ts | Shank and seat, variant sizing, shoulder dies and raised lettering |
| src/model/gem.ts, faceted.ts, cabochon.ts | Gem construction and optical shaders |
| src/model/inset.ts, dividers.ts, cluster.ts, panel.ts, inlay.ts | Settings and personalized tops |
| src/model/engraving.ts | Curved lettering and stencil-based incisions |
| src/model/accessories.ts, accessoryShadow.ts, ovalGifts.ts, crestGifts.ts, keepsakes.ts | Gift models, lighting and camera poses |
| src/OptionsPanel.tsx, FinishTiles.tsx, ReviewStep.tsx | Grouped ring options, finish pictures and review |
| scripts/finish-swatches.mjs | Finish pictures rendered from the ring model |
| scripts/crest.mjs | Logo and browser icons, cut from the class crest |
| scripts/academy-die.mjs | Reproducible relief geometry for the Academy side |
| src/model/dieDetail.ts, die.worker.ts | Relief normal and shadow calculation with main-thread fallback |
| src/mobile.css, useMobileViewport.ts | Phone and tablet layouts, safe areas and software keyboard handling |
| src/model/studio.ts, viewer.ts | HDR lighting, material reflections, cameras and rendering |

## Checks and static build

```sh
npx playwright install chromium webkit
npm test
npm run build
npm run check:pages
npm run preview
```

In a second terminal, run the browser checks against the preview server.

```sh
BASE_URL=http://127.0.0.1:4175/ npm run test:browser
npm run test:mobile
```

The tests cover independent pricing fixtures, compatibility, malformed and legacy links, persistence, sharing, undo and redo, PNG export, camera controls, image validation, cross-profile redaction, multiple rings, all accessory base rates and narrow touch layouts. The mobile suite emulates phone and tablet viewports in Chromium and WebKit. It includes simulated keyboard and safe-area changes. Chromium also checks multi-touch input, a lost graphics context, WebGL unavailability, retry and blocked workers. Native sharing is stubbed for privacy. The Pages check serves the production build under a project subfolder on loopback. See the [manual release guide](docs/GitHub-Pages.md) for the traffic test, hardware checks and hosting limits. The viewer loads separately and includes Three.js, which accounts for the build's large-chunk advisory.

If the stone catalog order, geometry or materials change, regenerate the swatches while the Vite **development** server is running.

```sh
node scripts/swatches.mjs
node scripts/cluster-swatches.mjs
node scripts/panel-swatches.mjs
node scripts/gift-swatches.mjs
```

Run `node scripts/academy-die.mjs` with the development server running to rebuild the Academy elevation after changing its contours. Follow with `node scripts/mobile-assets.mjs` to make the shipped lossless WebP height maps from both PNG masters. The script requires `cwebp` and checks the decoded maps pixel for pixel. Regenerate the gift swatches afterwards. Run `node scripts/poster.mjs` to refresh the starting image after changing the default design, framing or lighting. It also renders `public/preview.jpg`, the image messaging apps show for every shared link. Add `preview` to render only that image. These generated files are committed, so normal builds need none of these regeneration steps.

## GitHub Pages

Set **Settings → Pages → Build and deployment → Source** to **GitHub Actions** once. Each push to `main` then runs the unit tests and publishes the production build to [Class Ring Designer](https://cdaneb.github.io/class-ring-designer/). See the [deployment guide](docs/GitHub-Pages.md) for manual reruns and troubleshooting.

## Optional manual hosting

Use `npm run package:pages` on macOS to build, check and zip the site. The publishable files are the contents of `dist/`, also packaged in `West-Point-2028-site.zip`. Both are ignored by Git.

See [Publishing the Ring Studio on GitHub Pages](docs/GitHub-Pages.md) for how to add those files to your website and verify the release. Confirm artwork permissions before public use.
