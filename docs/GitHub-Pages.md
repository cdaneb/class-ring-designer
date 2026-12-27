# Publishing the Ring Studio on GitHub Pages

The studio is a static site. Opening a design, estimating a price, rotating the model and saving artwork all run in the visitor's browser. No server, tokens, analytics or database setup is required. Each browser profile has its own saved designs. Sharing uses a URL fragment with private text and images omitted.

## Automatic deployment

1. Open [the repository’s Pages settings](https://github.com/cdaneb/class-ring-designer/settings/pages). Under **Build and deployment**, set **Source** to **GitHub Actions**. Branch publishing from the source root serves uncompiled TypeScript and leaves the page blank.
2. Push the commit containing `.github/workflows/pages.yml` to `main`. Follow **Actions → Deploy Ring Studio to Pages**. The build job runs `npm ci`, `npm test` and `npm run build` on Node 26. Only the generated `dist/` directory is uploaded. The deploy job uses GitHub’s built-in credentials.
3. Check [the live studio](https://cdaneb.github.io/class-ring-designer/) once deployment succeeds. Expect the default ring, six views and a $3,490 estimate. The page source should load JavaScript from `./assets/`.
4. Future pushes to `main` repeat the process. To retry after a settings change, choose **Actions → Deploy Ring Studio to Pages → Run workflow** and select `main`. To roll back, revert the unwanted change and push the revert to `main`.

## Optional manual publishing to another website

1. Unzip `West-Point-2028-site.zip` into a dedicated folder in the website's publishing source, for example `class-ring-designer/`. The folder should contain `index.html`, `crest.webp`, the icon PNG files, `preview.jpg`, `assets/`, `inlay-fonts/`, `third-party-notices.txt` and the hidden `.nojekyll` file. The ZIP is only a transfer package.
2. Keep the existing site's home page and publishing configuration intact. For a site with a build tool, copy the ring folder into its static file directory or final output. Keep Vite's hashed filenames and relative paths. The site runs at any depth. In a dedicated Pages deployment the contents can also go directly in the publishing root. Put `.nojekyll` at the publishing root only if that entire site is plain static HTML. A parent site using Jekyll should keep its normal build.
3. Link to the folder with a trailing slash, for example `/class-ring-designer/` when placed directly under a domain root. Include the parent project path for a project site. Commit and push through the website's normal GitHub process. The studio checkout contains source files, and its generated `dist/` directory is ignored. Pushing only that source checkout leaves the generated site unpublished.
4. Check the live address in a fresh browser profile after Pages finishes. Verify a shared URL in a second profile, then check a physical phone in portrait and landscape. The software keyboard should leave the active field visible. Try saving a design, closing the tab and reopening it in the same browser. Saved designs stay with that origin and browser. A domain change creates a separate library.

GitHub supports branch publishing from the root or the `/docs` folder, as well as workflow deployments. Use the existing site's [Pages publishing source](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site). The `docs/` directory in this source checkout holds project documentation. The workflow in this repository targets its own Pages site.

## Rebuild and verify locally

From the studio checkout, use Node 24 or newer. Install dependencies and test browsers once.

```sh
npm ci
npx playwright install chromium webkit
```

Then run the release checks. Packaging invokes the build and the loopback test, then uses the macOS or Linux `zip` command. No step pushes to GitHub.

```sh
npm test
npm run package:pages
npm run preview
```

Use a second terminal while preview is running.

```sh
BASE_URL=http://127.0.0.1:4175/ npm run test:browser
npm run test:mobile
```

For a smoke test, start with the $3,490 default and select Light amethyst. The open back and $40 stone should bring the estimate to $3,150. Check the Academy view, the inside engraving editor, the accessory gallery, a saved design and a shared link. On phones with WebGL 2 unavailable, confirm the price and saving controls still work.

## Traffic and limits

The mobile release measured 2.67 MB for the complete uncompressed folder. A fresh default visit requested 12 unique files, about 1.67 MB uncompressed or 811 KB with gzip on text. Visiting a shared design or opening more editors can load additional files. The built-in test allows up to 3 MB for the directory and 1 MB of compressed initial response bodies.

| Traffic scenario | Estimated response bodies |
| --- | ---: |
| 1,000 fresh default visits with text compressed | 0.81 GB |
| 1,500 fresh default visits with text compressed | 1.22 GB |
| Every file once, uncompressed, for 1,500 visitors | 4.00 GB |

The figures use decimal units and exclude headers, retries, repeat visits and the parent website. `npm run check:pages` opens the built site with Chromium in a nested folder on loopback. It verifies the initial files and optional imports, then replays the 12 initial requests for 1,500 fresh sessions with a pool of up to 64 HTTP connections. All 18,000 local responses returned the expected status and length in the release run. This tests file delivery and transfer size. It does not measure live GitHub capacity, 1,500 simultaneous browsers or physical phone graphics.

[GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) include a 1 GB published site size, a soft 100 GB monthly bandwidth limit and potential rate limiting. Account for the rest of the site, repeat traffic and peaks. Keep previous hashed assets available through a rollout if possible so open tabs can still load deferred options. Restore the previous complete folder and republish to roll back.
