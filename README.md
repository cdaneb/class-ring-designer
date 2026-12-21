# West Point · Class of 2028 Ring Studio

An independent 3D design study for the **Large official ring**. The reference is the Herff Jones Class of 2028 catalog. This first prototype is for previewing and comparing options. It does not submit orders or provide binding prices.

## Run locally

The working copy already has its dependencies installed. For a new checkout, install Node 24 or newer and run `npm ci` first.

```sh
npm run dev
```

Open [the local studio](http://127.0.0.1:5175/) in a browser with WebGL 2. The development server binds to loopback. Stop it with Control-C.

- Drag, pinch, scroll or use the arrow and plus/minus keys with the canvas focused. Choose a thumbnail to frame a particular detail. Escape exits the expanded view. The camera icon exports a 1600 × 1600 transparent PNG of the current angle.
- Start with 14K yellow gold, Dark Antique, closed back and smooth genuine black onyx ($3,490). Choose genuine light amethyst. The open body costs $3,110 and the amethyst adds $40. The new total is $3,150. Inspect the opening with **Inside**.
- Expand **Construction** to change the back or palmside. Onyx allows either back and keeps the current one when switching from amethyst. The finish menu limits white gold to Dark Antique and Natural.
- Select **Estimated total** to inspect the catalog page and charge for each option, or print the estimate. Prices exclude taxes and shipping and can change with the gold market.
- **Save design** stores a named configuration, estimate and thumbnail locally in IndexedDB. The library belongs to the current browser and origin. Clearing site data will remove it.
- **Share** encodes only the options in the link fragment. Recipient browsers validate them and calculate prices locally. A loopback link works on the host computer while the server is running. For remote sharing use the final published URL with the same fragment.

## Prototype scope

The viewer supports 10K, 14K and 18K yellow or white gold, four finishes where eligible, two backs, two palmsides, black onyx and three amethyst shades. The two shoulder designs, stars and raised lettering are fixed. Both Ts have straightened crossbars. The class shoulder includes the 28 links described by the [West Point Association of Graduates](https://www.westpointaog.org/news/west-point-class-of-2028-crest-unveiling/).

The 12 × 10 mm seat is based on page 8. The band profile, 19 mm display bore, stone cuts, optical properties, engraving depths and unseen surfaces are estimates from photos. This model cannot determine fit. The colors depend on the lighting and display. The viewer uses procedurally built meshes so geometry can change in the browser without loading separate GLBs. Its two height fields were derived from the supplied catalog references. Original photos are excluded.

The [project plan](docs/West-Point-2028-Plan.md) and [price register](docs/Price-register.md) also describe future work. Medium, Miniature, Battle, other stones, inlays, panels, engraving and gifts remain outside this prototype. The 180 distinct supported combinations have independent price fixtures. Catalog entries outside this set have not been audited.

## Source map

| Location | Role |
|---|---|
| src/catalog.ts | Versioned link format, compatibility, Large prices and labels |
| src/storage.ts | Local library |
| src/main.tsx, src/style.css | Dashboard, camera controls, sharing, estimate and saved designs |
| src/model/body.ts | Shank, seat, mouldings and inner construction in millimeters |
| src/model/relief.ts | Displaced shoulder dies, fine normals and occlusion |
| src/model/bezel.ts | Wrapped lettering, stars and their contact shadows |
| src/model/gem.ts | Onyx cabochon, faceted gemstone shape and optical shader |
| src/model/studio.ts | HDR lighting, finish materials and interior reflections |
| src/model/viewer.ts | On-demand rendering, camera, previews and export |

## Checks and static build

```sh
npm test
npm run build
npm run preview
```

In a second terminal, use the preview server for the browser checks.

```sh
npx playwright install chromium
BASE_URL=http://127.0.0.1:4175/ npm run test:browser
```

The tests exercise pricing, invalid combinations, links, camera movement, image export, persistence, sharing and narrow touch layouts. The browser suite uses headless Chromium and software WebGL. Actual phones, Safari, graphics hardware and sustained production traffic still need testing. The viewer is lazy-loaded and contains Three.js, which accounts for the build's large-chunk advisory.

## Manual hosting

Vite produces the static site in `dist/`. Relative URLs support a nested folder such as `/class-ring-visualizer/`. Keep its trailing slash. For an existing static website, copy the **contents** of the built directory into the intended site folder, preserving the assets folder, and use the owner's normal GitHub Pages publishing process. If the website has a build step, copy into its final output before deployment. Test the final path, a shared link and a clean browser profile before announcing it.

This repository has no automatic deployment workflow. It does not require credentials or a server-side database. Keep the source, private references and local saves out of the hosted files. Confirm artwork permissions before public use. For rollback, restore the prior site folder or rebuild the previous source revision and publish its complete output.
