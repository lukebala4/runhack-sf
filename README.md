# Running Hackathon San Francisco

Static San Francisco website, published at https://lukebala4.github.io/runhack-sf/.

GitHub Pages serves the root of the `main` branch. Push changes to `main` to publish. `.nojekyll` preserves the static files without Jekyll processing; there are no build dependencies.

## Local preview

Run `python3 -m http.server 5175 --bind 127.0.0.1` from this repository, then open http://127.0.0.1:5175/.

The home page is `index.html`, styled by `study.css`, with inline video, the explorable twelve-photo catalogue and mascot interactions in `study.js`. Press coverage is part of the home page; `media.html` redirects old links to `/#media`. Sponsor and contact buttons open editable email drafts and send nothing automatically.

## One public website

Use **https://lukebala4.github.io/runhack-sf/** as the canonical shareable link. GitHub Pages still serves only `main` at `/`; deployment records are revisions of this same site. The home page does not expose internal version selectors. Existing `creative/` routes are preserved historical studies, not separate deployments.

To update only the public home page from the approved local study:

```sh
python3 scripts/sync_public_study.py --source '/path/to/Runninghack SF Planning/24 Meadow Lilac'
node --check study.js
```

This copies referenced assets and licence files into `assets/catalogue/`, strips internal workspace links, adds share metadata, and writes `publication-manifest.json` with file hashes. It preserves the Creative Warehouse, original shared assets and unrelated files. Review the changes, verify desktop and phone behavior, then push the scoped commit to `main`.

Since 2 December 2026 the home page (`index.html`, `study.css`) also carries edits made in this repository by hand: the new Running Hackathon logo and tab icons, and the Devin mascot removed. They are not in the source study, so running the sync again would undo them until the same edits are made there. `publication-manifest.json` records the last sync, not these edits.

## runninghackathon.com

https://www.runninghackathon.com serves the San Francisco journey site on its own, without the rest of this repository. Its source is `creative/28 Journey Website II/`, the same files GitHub Pages serves at `/runhack-sf/creative/28%20Journey%20Website%20II/`.

A push to `main` updates GitHub Pages only. To publish to the domain, run `node scripts/deploy_site.mjs` from the repository root afterwards. It runs `scripts/build_site.mjs`, which writes `dist/` with the site's pages at the root and only the files under `assets/` that they use, and uploads that folder to the Vercel project `runninghackathon` (team "Running Hack", which owns the domain) as the live site. It needs Vercel's command-line tool, signed in (`vercel login`). With `--preview` it uploads without replacing the live site. `vercel.json` holds the rules Vercel applies when serving, and the build settings should the repository ever be connected to Vercel directly. To look at what will be published first, run `node scripts/build_site.mjs` and open `dist/index.html` through the local preview server.

The Barcelona site that used to answer at that address (repository `lukebala4/runninghackathonv2`, Vercel project `runninghackathonv2`) is unchanged and now lives at https://barcelona.runninghackathon.com; its old `/event-privacy` address on the main domain redirects there.

## Archived creative workspace

`creative/` is a generated static export. Its `export-manifest.json` records the complete source-file set and SHA-256 hashes. The exporter follows the catalog, page links, styles, scripts and data references; it rewrites localhost and planning-root URLs for `/runhack-sf/creative/`, resolves shared symlink assets to canonical files, retains licence notices, and generates browsable directory pages where the local Python server previously provided listings. Authoring scripts, hidden files and unrelated local files are excluded. Source studies are preserved unchanged.

To refresh the shared workspace from the local authoring collection, run:

```sh
python3 scripts/export_creative_workspace.py --source '/path/to/Runninghack SF Planning'
```

Review and commit the resulting `creative/` changes, then push `main`. Publishing does not synchronise edits back to the local planning collection.

The London film streams from its existing public Vercel Blob URL, so continued playback depends on that external host. It has no supplied accurate caption track.

Geist and the supplied PostHog licence notices are retained in `assets/licenses/`. Sponsor marks and the official Devin mascot belong to their respective owners. The supplied mockup records the adapted PostHog running mascot as not approved for public use and does not establish SF sponsorship agreements. Publishing this copy does not resolve those permissions. Other artwork includes generated or edited images; no new artwork was generated for this deployment. No blanket licence is granted over third-party artwork.
