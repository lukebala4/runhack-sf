# Running Hackathon San Francisco

The live San Francisco website is https://www.runninghackathon.com/. The creative archive is in the [creative directory](./creative/).

## Local preview

Run `python3 -m http.server 5175 --bind 127.0.0.1` from this repository and open [Journey Website II](http://127.0.0.1:5175/creative/28%20Journey%20Website%20II/).

## runninghackathon.com

Vercel serves the San Francisco site from `creative/28 Journey Website II/`. GitHub Pages is disabled for this repository.

After pushing to `main`, run `node scripts/deploy_site.mjs` from the repository root to publish to the domain. It runs `scripts/build_site.mjs`, which writes `dist/` with the site's pages at the root and only the files under `assets/` that they use, and uploads that folder to the Vercel project `runninghackathon` (team "Running Hack", which owns the domain) as the live site. It needs Vercel's command-line tool, signed in (`vercel login`). With `--preview` it uploads without replacing the live site. `vercel.json` holds the rules Vercel applies when serving, and the build settings should the repository ever be connected to Vercel directly. To look at what will be published first, run `node scripts/build_site.mjs` and open `dist/index.html` through the local preview server.

The Barcelona site that used to answer at that address (repository `lukebala4/runninghackathonv2`, Vercel project `runninghackathonv2`) is unchanged and now lives at https://barcelona.runninghackathon.com; its old `/event-privacy` address on the main domain redirects there.

## Archived creative workspace

`creative/` is a generated static export. Its `export-manifest.json` records the complete source-file set and SHA-256 hashes. The exporter follows the catalog, page links, styles, scripts and data references; it rewrites localhost and planning-root URLs for `/runhack-sf/creative/`, resolves shared symlink assets to canonical files, retains licence notices, and generates browsable directory pages where the local Python server previously provided listings. Authoring scripts, hidden files and unrelated local files are excluded. Source studies are preserved unchanged.

To refresh the shared workspace from the local authoring collection, run:

```sh
python3 scripts/export_creative_workspace.py --source '/path/to/Runninghack SF Planning'
```

Review and commit the resulting `creative/` changes, then push `main`. Publishing does not synchronise edits back to the local planning collection.

The homepage plays the full London and Barcelona films. Each has its own preview and seek strip. The build generates `london-film.html` and `barcelona-film.html` from `scripts/films.mjs`, including the video metadata used in the sitemap. London uses landscape video and Barcelona keeps its original portrait framing. No separate caption tracks were supplied.

Geist and the supplied PostHog licence notices are retained in `assets/licenses/`. Sponsor marks and the official Devin mascot belong to their respective owners. The supplied mockup records the adapted PostHog running mascot as not approved for public use and does not establish SF sponsorship agreements. Publishing this copy does not resolve those permissions. Other artwork includes generated or edited images; no new artwork was generated for this deployment. No blanket licence is granted over third-party artwork.
