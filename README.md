# mashadi.io

The public site for the Mashadi community. Megillah, the community magazine, lives at `/megillah`.

## Add a new issue

1. Sign in at `/admin` with the Firebase account that is allowed to edit issues.
2. Choose **Add issue**. Enter the issue number and release date, then upload the cover and the PDF.
3. The cover and PDF are stored in Firebase Storage (`thumbnails/…` and `pdfs/…`) and the record is saved in the `megillahs` Firestore collection.

After the rules in `firestore.rules` are deployed, only Megillah admins can write issue records. Add the uploader’s email to `config/admins` (lowercase) or to `MEGILLAH_ADMIN_EMAILS` before deploying if it is not already `adam@mashadiyouth.org` or `adam.etessami@gmail.com`.

## Re-run OCR and the article index for one issue

The ingest script downloads the PDF, reads the text layer, and OCRs any page that has almost no embedded text (image-only scans such as issue 102). It renders each page to a JPEG, uploads it to `megillah-pages/{issue}/{page}.jpg`, and writes:

- `data/megillah-index/{issue}.json` — page text, table of contents, and one record per article
- `data/megillah-people.json` — people, families, places, and organizations linked back to issue, article, and page

Requires Poppler (`pdftotext`, `pdfinfo`, `pdftoppm`) and Tesseract (`tesseract` with the `eng` language data).

```bash
npm run ingest -- --issue 108
npm run ingest -- --issue 102 --force
npm run ingest -- --limit 5
npm run ingest
```

Newest issues are processed first. An issue that was already ingested is skipped unless you pass `--force`. Commit the updated JSON and deploy so search, the reader, and the summary pick it up.

If you only change how articles or names are parsed, `npx tsx scripts/rebuild-articles.ts` rebuilds those records from the page text already saved, without downloading the PDFs again.

There is no separate search vendor. The site searches `data/megillah-search.json`, a compact index written at the end of ingest. Rebuild it with `npx tsx scripts/build-search-index.ts` after `rebuild-articles`. Admin corrections (titles, tags, authors, people) are saved in Firestore and override the files without a new ingest.

## Highlight blurbs

Short blurbs live in `data/megillah-blurbs.json` as `{ issue, date, blurb, source_notes }`. A missing blurb is fine: the cover and the issue page simply omit it.

- Cover cards show one truncated line. The issue summary shows the full sentence at the top.
- To refresh from the working blurb file on this machine: `npm run blurbs:sync`
- Admins can edit a blurb on the issue page. That writes `megillahBlurbs/{issue}` in Firestore and overrides the file. **Use archive blurb** deletes the override.

## Article catalog

Classified articles live in `data/megillah-articles.csv` and `data/megillah-articles.json`. Those files are the seed and the backup export. The live catalog is the Firestore collection `megillahArticles`, edited at `/admin/articles`. Topics are edited at `/admin/topics` (`megillahTopics`). Public topic pages, contributor profiles, search chips, and issue contents read that live catalog, cached for a minute and refreshed when an admin saves.

Rebuild the seed from the OCR index with `npx tsx scripts/build-catalog.ts`, then load it with `npx tsx scripts/seed-catalog.ts`. Before launch, deploy `firestore.rules` (`megillahArticles` and `megillahTopics`: public read, admin write). No extra composite index is required; the site reads each collection and filters in memory.

## Search, articles, and throwbacks

Search matches names in a forgiving way: case, punctuation, and common transliteration spellings (`Hakimi` / `Hakimy`, `Dilamani` / `Dilmanian`) still find each other, and the records stay separate. Results are grouped by issue, with the page, a snippet, and a link that opens the reader on that page. Filters cover subject, decade, year, and author. Name suggestions come from the people index.

`GET /api/megillah/throwback` returns the “Today in Megillah history” selection as JSON, including `socialText` ready to paste into a post. The same section is on `/megillah`, with a **Copy for a social post** button. It uses every ingested issue: this calendar month in earlier years, then a stable daily throwback when nothing matches. `/sitemap.xml` lists the archive and each issue page. Sharing an issue link uses that issue’s cover as the preview image.

## Accounts, comments, and likes

Reading is public. Commenting and liking require a signed-in account:

- Google
- Email and password
- Email sign-in link

Signing in never asks for a username. A comment shows the account’s display name, or the part of the email before the @ when the account has no name. Older comments keep the username they were posted with. One like per person per issue; tapping again removes it. Likes are enforced as the document id `{issue}_{uid}`. Comments are limited to one every 30 seconds by the document id, plus a length limit.

Admins (verified email on the list below) see **Delete** on each comment. `/admin/comments` lists recent comments, can block or unblock a user, and exports the notification list as CSV.

Seeded admins:

- adam@mashadiyouth.org
- adam.etessami@gmail.com

Add more in Firestore `config/admins` as a lowercase `emails` array, or with the `MEGILLAH_ADMIN_EMAILS` environment variable (comma-separated). Admin actions are checked in the API and in `firestore.rules`.

## Firebase setup the owner needs to do

The project is `megillah-data`. No Typesense, Algolia, or Postgres account is required.

1. Firebase console → Authentication → Sign-in method:
   - Enable **Google**
   - Enable **Email/Password**
   - Enable **Email link (passwordless sign-in)**
2. Authentication → Settings → Authorized domains. Add `mashadi.io`, `www.mashadi.io`, and any Vercel preview host you want to sign in on. `localhost` is already allowed for local development.
3. Deploy the rules so the checks are enforced in the database, not only in the app:

```bash
firebase deploy --only firestore:rules
```

Until that deploy, the existing database rules still allow unauthenticated writes. The app already refuses unauthenticated comment, like, and admin actions, but a direct Firestore client could bypass that until the rules file is live.

Wedding galleries stay publicly readable and writable in the rules file, because those pages do not use Firebase Auth.

## New-issue email list

The public page no longer collects addresses. Existing `{ email, name, createdAt }` records stay in `megillahSubscribers`, using the lowercase email as the document id. Nothing is sent.

Export from **Comments** in the admin, or:

```bash
npm run export:subscribers
```

## Known archive metadata problems

Corrected from the printed covers: issue 64 is April 1999 (it had been stored as April 1998), and issue 44 is April 1994 (it had been stored as July 1994, the same month as issue 45).

Still recorded, not corrected:

- Issue 60 is also dated April 1998.
- Issues 8 and 9 are both dated May 1984, and their cover files are byte-identical. The shared cover reads “Volume 1 No. 8-9 April/May 1984”. Neither has a PDF.
- Issues 4 and 5 share one cover file. The masthead on that image reads as issue 5, January–February 1985, while issue 4’s stored date is December 1983. Issue 5 has no release date and no PDF.
- No release date: issues 5, 7, 11, 13–16, 20, 22, 86–90, and 97. Issue 97 does have a PDF and a cover; the PDF is the January 2011 issue (its pages say Number 97).
- Issues 86–90 have no cover, no date, and no PDF. There is nothing in Storage to open, so those files 404.
- `pdfs/98.pdf` is byte-identical to `pdfs/97.pdf` (same size, same MD5 `JIf9AaXcH3IkIYdUOFf1GQ==`). The file shown for issue 98 is issue 97’s PDF, whose pages say Number 97, January 2011. Issue 98’s cover is a different file and was left as uploaded.
- Issue 10 is present (June 1984, cover and PDF). It is not missing. Issue 5 is only an empty-ish record, as noted above.
- Issues 1–4 are stored as September–December 1983. Issue 1’s cover shows Persian “شماره ۱” and September 1983, and does not print an English issue number. Issues 2 and 3 have dates but no cover and no PDF.
- No PDF (and often no cover) for issues 2, 3, 4, 5, 7, 8, 9, 11, 12, 13, 14, 15, 16, 22, and 86–90. Issue 12 has a date (January 1985) but no files. Issue 20 has a PDF and no date.
- Issue 102 is a scanned PDF with no text layer. The ingest script OCRs those pages with Tesseract instead of trusting `pdftotext`.
