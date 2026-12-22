# West Point · Class of 2028 Ring Studio

An independent, interactive 3D preview based on the Herff Jones Class of 2028 printed catalog and the supplied crest photograph. Designs and estimates run in the browser. The site accepts no orders or payments.

## Run locally

The working copy already has its dependencies installed. For a new checkout, install Node 24 or newer and run `npm ci` first.

```sh
npm run dev
```

Open [the local studio](http://127.0.0.1:5175/) in a browser with WebGL 2. The development server binds to loopback. Stop it with Control-C.

- Drag, pinch, scroll or use the arrow and plus/minus keys with the canvas focused. Choose **Top** for the bezel or **Class** for the Class of 2028 relief. Escape exits full screen. The camera icon exports a transparent 1600 × 1600 PNG.
- Choose ring family and size under the title. **Browse stones** searches by name, month or family. Select a stone to preview it, then **Done** to compare cuts or shades. Use the undo and redo arrows to revisit recent changes.
- **Special setting** offers Crown, Royal and eligible gold inlays. **Base dividers** replaces the two stars. **Construction** adjusts the back and palmside. The **Cluster** and **Metal top** tabs each replace the single center and its charges.
- Select the running price to inspect or print the line items with catalog page numbers. A **Known subtotal** excludes unresolved charges and flags the rows needing confirmation. Estimates exclude tax and shipping. The catalog warns that gold prices can change.
- **Save design** stores a name, configuration, estimate and thumbnail in IndexedDB on this device. Saved designs belong to the browser profile and site origin. Clearing site data removes them. Reopening a saved design recalculates prices.
- **Share** encodes the design in the URL fragment. Names stay private. Initials are omitted unless explicitly included. Domed lettering preserves a letter count so the estimate survives redaction. Images can show initials. A localhost link works on the host computer while the server is running. For remote sharing use the published site with the same fragment.

## What is modeled

The studio supports Large, Medium and Miniature styles, 10K, 14K and 18K yellow or white gold, eligible finishes, open or closed backs, smooth and sculptured palmsides and the Ultrium Battle ring. The finger bore stays fixed at 19 mm for comparison. The 12 × 10, 10 × 8 and 7 × 5 mm measurements are stone seats. This preview cannot determine finger fit.

Pages 7–9 supply **67 center choices and 161 illustrated stone and cut combinations**. The viewer uses cut geometry, internal ray tracing, refraction, absorption, lighting and procedural surface patterns. Sunburst, tiger eye, cat’s eye, star sapphire, opal and the two granite options have dedicated treatments. The picker swatches come from these same meshes. The ring also supports paired divider stones, Crown and Royal insets, three inlay styles, all 16 cluster designs, Compass, Freedom, Polaris, a satin gold dome with Old English lettering and the Large black star sapphire panel.

The raised WEST POINT lettering and 2028 numerals follow the printed bezel. Both T crossbars are straight with scroll-shaped stems. The class shoulder incorporates the supplied crest, including its eagle, swords, USMA banner, motto and the chain around 28. Original catalog photographs are excluded from the site.

The band profiles, gemstone optics, exact cuts, relief depths, mount dimensions, halo counts, colors and hidden surfaces are visual approximations. Cluster examples show the page 13 colors while the full render uses the chosen center. The white cluster metal has one appearance across karats. Clarity affects the inset price. Domed lettering simulates a recess. The inlay preview supports up to three letters. Two font licenses are included in `public/inlay-fonts/`.

## Reading the estimates

- The default 14K Large yellow gold closed ring with smooth black onyx costs $3,490. Light amethyst switches to the $3,110 open base and adds $40. The result is $3,150. Synthetic Diamond Sunburst on a closed 14K Large ring costs $3,552.
- Page 7 Diamond Faceted and Sunburst cuts add $62 once. Blank Black Spinel Sunburst cells are unavailable. Battle rings use the page 6 inclusive price for onyx, composite granite or a plain synthetic birthstone, previewed smooth. A cadet-supplied genuine center uses a $150 setting fee in place of the center price. Confirm fit, documentation and any additional labor.
- The printed Crown or Royal fee is added once to the chosen inset. The controls use smooth hosts for these mounts. A gold inlay adds $40 once. Dividers are priced as a pair. The broad A300 and A308 previews obscure the dividers and exclude this upgrade.
- The page 12 tables already include a synthetic center. The $221 star sapphire footnote is applied to the marked CZ table. Diamond surrounds with a star sapphire need confirmation. Genuine-center cluster prices are unlisted, so the entire cluster is excluded from the known subtotal. Confirm stone and setting availability with Herff Jones.
- Other quote cases include Large and Medium genuine ruby and emerald, alternate onyx cuts, panel accent charges, custom tops and antique lettering. The Natural rate for the Miniature is unresolved between the $20 accessory and $45 official finish listings. Metal panel karat follows the body. The decorative white panel charge is independent of the body color charge.

The [project plan](docs/West-Point-2028-Plan.md) and [price register](docs/Price-register.md) cover further work. Interior engraving, uploading custom art, non-ring gifts and accessory ordering are outside this version. The custom top selection shows a blank placeholder and requires a quote.

## Source map

| Location | Role |
|---|---|
| src/catalog.ts | Compatibility, normalization, estimate lines, v1 migration and v2 links |
| src/stones.ts, src/extras.ts, src/clusterPrices.ts, src/panels.ts | Catalog options and price tables |
| src/storage.ts | Local library |
| src/main.tsx, src/StonePicker.tsx, src/TopControls.tsx, src/SettingControls.tsx | Configuration dashboard and sharing |
| src/model/body.ts, fit.ts, relief.ts, bezel.ts | Shank and seat, variant sizing, shoulder dies and raised lettering |
| src/model/gem.ts, faceted.ts, cabochon.ts | Gem construction and optical shaders |
| src/model/inset.ts, dividers.ts, cluster.ts, panel.ts, inlay.ts | Settings and personalized tops |
| src/model/studio.ts, viewer.ts | HDR lighting, material reflections, cameras and rendering |

## Checks and static build

```sh
npm test
npm run build
npm run preview
```

In a second terminal, run the browser checks against the preview server.

```sh
npx playwright install chromium
BASE_URL=http://127.0.0.1:4175/ npm run test:browser
```

The tests cover independent pricing fixtures, compatibility, malformed and legacy links, persistence, sharing, undo and redo, PNG export, camera controls and narrow touch layouts. Browser checks use Chromium with software WebGL. Actual phones, Safari, graphics hardware and sustained production traffic still need testing. The viewer loads separately and includes Three.js, which accounts for the build's large-chunk advisory.

If the stone catalog order, geometry or materials change, regenerate the swatches while the Vite **development** server is running.

```sh
node scripts/swatches.mjs
node scripts/cluster-swatches.mjs
node scripts/panel-swatches.mjs
```

## Manual hosting

Vite produces the static site in `dist/`. Relative URLs support a nested folder such as `/class-ring-visualizer/`. Keep its trailing slash. For an existing static website, copy the contents of the built directory into the intended site folder, preserving the assets and inlay-fonts directories. If the website has a build step, copy into its final output before deployment. Test the final path, a shared link and a clean browser profile before announcing it.

There is no automatic deployment workflow. The site requires no credentials or server-side database. Confirm artwork permissions before public use. For rollback, restore the prior site folder or rebuild the previous source revision and publish its complete output.
