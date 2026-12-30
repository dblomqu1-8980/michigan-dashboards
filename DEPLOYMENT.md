# Deployment

Two sites, one repository.

| Site root | Domain | Vercel project |
|---|---|---|
| `sites/906/` | 906dashboard.com | `906dashboard` |
| `sites/upnorth/` | upnorthdashboard.com | `upnorthdashboard` |

Everything outside `sites/` — `CLAUDE.md`, `SKILL.md`, `reference.md`,
`workflows`, `tools/`, `backup/`, `archive/` — is **never deployed**. That is
the point of the layout: internal files can't leak because they aren't inside a
site root, not because a blocklist remembers to exclude them.

---

## Travel dashboard releases

The repository contains a shared renderer and two deployable copies. Edit the files in `shared/` for travel pages, source handling, navigation and guide styles. Town, station, camera, route, ski area and county configuration is in `sites/<site>/api/_region.json`. Each site keeps its existing regional reports and editorial updates. The homepage is rendered by `api/dashboard.js`. Its URL and the individual travel pages are mapped in each project’s `vercel.json`.

Run these commands from the repository root after changing shared files, regional configuration, the widget solar calculation or the aurora time helpers.

```sh
node tools/sync-sites.cjs
node tools/sync-sites.cjs --check
node --test tests/*.test.cjs
```

Commit the shared changes and generated copies together. The sync command updates only the marked navigation block in each standalone guide. Keep the existing ski and snowmobile bulletin workflow. Check a preview for each project before promoting the same revision to main.

- Verify `/health.json` on each host. Read each feed’s `ok` flag and timestamp. A successful HTTP request alone does not mean all sources are working. Use `/sources.html` to inspect individual operator groups.
- Verify the bridge message against the Authority. Missing or stale status must direct visitors to the source. Only the Authority sets restrictions.
- Check the local date and time, including Dickinson County in Central Time. County pages are estimates. Update season-specific rules against the corrected Michigan DNR tables before publishing a new season.
- When adding a county page, include local travel guidance, a route, a sitemap entry and links in the hunting guide. Check a direct visit and a link back to the selected county.
- Test town changes on a phone in both color schemes. Check the home, roads, cameras, hunting, ski and snowmobile pages. Keep the official bridge and weather alert destinations separate from aurora subscriptions.


## ⚠️ Read this before touching DNS

**All three domains carry live IONOS email.** As of 2026-08-22:

```
906dashboard.com       MX -> mx00/mx01.ionos.com   SPF -> _spf-us.ionos.com
upnorthdashboard.com   MX -> mx00/mx01.ionos.com   SPF -> _spf-us.ionos.com
blomblog.com           MX -> mx00/mx01.ionos.com   SPF -> _spf-us.ionos.com
```

All three also hold **Google Search Console verification TXT records**.

**Do not move nameservers to Vercel.** Vercel's DNS would not carry these
records and email would stop delivering, silently, along with losing Search
Console verification.

Change **only** the `A` record (and add the `www` CNAME) at IONOS. Leave `NS`,
`MX`, `TXT` and `SPF` exactly as they are.

---

## Status

- [x] Repo restructured into site roots
- [x] `vercel.json` written for both sites
- [x] Verified both sites serve correctly from their new roots
- [x] Vercel projects created, Git-linked, deploying from `main`
- [x] Deployments verified over HTTP (see below)
- [x] DNS cutover complete for all three domains (2026-08-23)

**Migration complete.** Both sites serve from Vercel; email is unaffected.

Live now:

| Project | Root Directory | URL |
|---|---|---|
| `906dashboard` | `sites/906` | https://906dashboard.vercel.app |
| `upnorthdashboard` | `sites/upnorth` | https://upnorthdashboard.vercel.app |

Every push to `main` redeploys both automatically.

---

## Verified on the deployments

Checked over HTTP against both `*.vercel.app` URLs:

- every page and asset serves `200`, including all waterfall photos
- `CLAUDE.md`, `SKILL.md`, `reference.md`, `DEPLOYMENT.md`, `workflows`,
  `archive/`, `tools/` and `vercel.json` all `404` — the site roots hold
- `.html` URLs serve directly with no redirect, confirming `cleanUrls` is off
- all three legacy Agate Falls pages carry `X-Robots-Tag: noindex, nofollow`
- security headers present on every response
- both fall pages render fully and the live colour model returns real
  Open-Meteo data with no console errors

Two defects were found this way and fixed in `68885e5`:

1. **`.htaccess` was publicly readable** on both sites. Vercel serves it as an
   ordinary static file, publishing the internal rewrite rules. Now excluded
   via `.vercelignore` in each site root.
2. **`agate falls.shtml` had no `noindex`.** A literal space in a `vercel.json`
   header `source` does not match the encoded request path. Replaced with
   `/(.*\.shtml)`.

The host-conditional redirects in `vercel.json` (blomblog → 906, www → apex)
**cannot be tested until DNS points at Vercel**, since those hosts have to
reach the project for the rule to fire. Verify them right after cutover using
the commands below.

## DNS cutover

Full record-level audit taken 2026-08-22. All three domains sit on IONOS
nameservers (`ui-dns.*`) and share one host, `74.208.236.156`.

### Two traps in the current records

**1. Every domain has an AAAA (IPv6) record — on both apex and www.**

```
@    AAAA  2607:f1c0:100f:f000::28b
www  AAAA  2607:f1c0:100f:f000::28b
```

Change only the A record and IPv6-capable visitors keep resolving to IONOS.
The result is a split brain: some people see Vercel, some see the old host,
and it looks intermittent rather than broken. **The AAAA records must be
deleted.** Vercel's apex is served by an A record only.

**2. `www` is currently an A record, not a CNAME.**

So `www` is a delete-then-create, not an edit: remove the `A` and `AAAA`,
then add a `CNAME`.

### Records that must survive untouched

These carry live email and verification. Do not edit or delete any of them:

| Record | Value | Purpose |
|---|---|---|
| `MX @` | `mx00.ionos.com`, `mx01.ionos.com` (both pri 10) | email delivery |
| `TXT @` | `v=spf1 include:_spf-us.ionos.com ~all` | SPF |
| `CNAME _dmarc` | `dmarc.ionos.com` | DMARC (`p=none`) |
| `CNAME autodiscover` | `adsredir.ionos.info` | Outlook autoconfig |
| `TXT @` | `google-site-verification=...` | Search Console |
| `NS` | `ns*.ui-dns.*` | **do not move nameservers** |

`blomblog.com` additionally has `mail` → `ghs.google.com` and `ftp` →
`216.250.120.227`. Leave both alone.

There are no CAA records on any of the three, so nothing blocks Vercel from
issuing certificates.

### Step 0 — the day before: lower TTL

Every record is currently at **TTL 3600** (1 hour), which means a mistake takes
an hour to undo. In IONOS, edit the apex `A` and `www` records and set TTL to
**300**. Wait an hour for the old TTL to expire, then do the cutover. Restore
TTL to 3600 a few days after everything is confirmed.

### Step 1 — add the domains in Vercel first

Do this **before** touching IONOS, so Vercel is ready to issue the certificate
the moment DNS resolves.

**Project `906dashboard`** → Settings → Domains → Add:
- `906dashboard.com` — leave as primary
- `www.906dashboard.com` — choose **Redirect to `906dashboard.com`**, 301
- `blomblog.com` — choose **Redirect to `906dashboard.com`**, 301
- `www.blomblog.com` — choose **Redirect to `906dashboard.com`**, 301

**Project `upnorthdashboard`** → Settings → Domains → Add:
- `upnorthdashboard.com` — primary
- `www.upnorthdashboard.com` — **Redirect to `upnorthdashboard.com`**, 301

Vercel will show each domain as misconfigured and display the exact records it
wants. **Copy the `www` CNAME target from that screen.** Vercel issues
account- and region-specific targets, and their own docs show two different
values (`cname.vercel-dns.com` and `cname.vercel-dns-0.com`). The Domains tab
is authoritative; a guessed target is an outage.

### Step 2 — change the records at IONOS

Menu → **Domains & SSL** → click the domain → **DNS** tab.

Do one domain at a time, in this order: `upnorthdashboard.com` first (smallest
site, proves the process), then `906dashboard.com`, then `blomblog.com`.

For each domain:

| Action | Type | Name | Value |
|---|---|---|---|
| **DELETE** | `AAAA` | `@` | `2607:f1c0:100f:f000::28b` |
| **DELETE** | `AAAA` | `www` | `2607:f1c0:100f:f000::28b` |
| **DELETE** | `A` | `www` | `74.208.236.156` |
| **EDIT** | `A` | `@` | `74.208.236.156` → **`76.76.21.21`** |
| **ADD** | `CNAME` | `www` | *the target Vercel shows* |

Use `76.76.21.21` only if that is what Vercel's Domains tab shows for the apex;
it is the long-standing value, but trust the panel over this file.

**Likely snag:** if the domain is bound to an IONOS hosting package or website,
IONOS greys out the `A` record and shows something like "managed by your
hosting". You have to disconnect the site from the hosting package first —
Domains & SSL → the domain → **Destination** → change to **External / point to
an IP address**. Only then does the A record become editable.

### Verify after cutover

```bash
# 1. IPv4 and IPv6 must BOTH point at Vercel (or IPv6 must not resolve at all)
for d in 906dashboard.com upnorthdashboard.com blomblog.com; do
  echo "$d  A=$(dig +short A $d | tr '\n' ' ') AAAA=$(dig +short AAAA $d | tr '\n' ' ')"
done

# 2. Pages and redirects
for u in https://906dashboard.com/ https://906dashboard.com/fall.html \
         https://www.906dashboard.com/ http://blomblog.com/waterfalls.html \
         https://upnorthdashboard.com/ https://upnorthdashboard.com/fall.html; do
  echo "$(curl -s -o /dev/null -w '%{http_code} -> %{redirect_url}' -L "$u")  $u"
done

# 3. Email records must be unchanged
for d in 906dashboard.com upnorthdashboard.com blomblog.com; do
  echo "$d MX=$(dig +short MX $d | tr '\n' ' ') SPF=$(dig +short TXT $d | grep spf1)"
done
```

The AAAA check in step 1 is the one people skip. If it still returns
`2607:f1c0:...` you are half-migrated and some visitors are on the old host.

Expected: `200` on the four real pages; `blomblog.com/waterfalls.html` and the
`www` hosts land on their apex equivalents with the path preserved.

Confirm the legacy pages still carry `noindex`:

```bash
curl -sI https://906dashboard.com/agatefalls.html | grep -i x-robots-tag
```

Confirm email still flows — send a test to an address on each domain, and
reply to it, so both inbound and outbound are proven.

### Rollback

If anything is wrong, put the records back:

| Type | Name | Value |
|---|---|---|
| `A` | `@` | `74.208.236.156` |
| `AAAA` | `@` | `2607:f1c0:100f:f000::28b` |
| `A` | `www` | `74.208.236.156` |
| `AAAA` | `www` | `2607:f1c0:100f:f000::28b` |

…and delete the `www` CNAME. With TTL at 300 this takes effect in ~5 minutes.
The IONOS host is untouched throughout the migration, so it is still serving
and rollback is just a DNS change. Do not delete anything on IONOS until the
Vercel deployments have been live and correct for at least a week.

---

## Final state (2026-08-23)

| Host | Behaviour |
|---|---|
| `906dashboard.com` | serves from Vercel, apex is primary, 200 direct |
| `www.906dashboard.com` | 308 → apex |
| `upnorthdashboard.com` | serves from Vercel, apex is primary |
| `www.upnorthdashboard.com` | 308 → apex |
| `blomblog.com` | 308 → `906dashboard.com`, path preserved |
| `www.blomblog.com` | 308 → `906dashboard.com` |

All redirects are **308 permanent**. Vercel's dropdown defaults to 307
(temporary), which does not consolidate ranking signals — check this if a
domain is ever re-added.

Every hostname's direction lives in the **Vercel Domains tab**, not in
`vercel.json`. See the note below on why.

Verified: every page 200s on both sites; `CLAUDE.md`, `SKILL.md`,
`DEPLOYMENT.md`, `workflows`, `.htaccess` and `vercel.json` all 404 on both;
`noindex` holds on the three legacy Agate Falls pages; MX, SPF, DKIM (s1/s2),
DMARC and autodiscover are unchanged on all three domains.

## Host redirects belong in the Domains tab, never in vercel.json

`906dashboard.com` went down during cutover because Vercel's Domains tab had
the apex redirecting to `www` while `vercel.json` redirected `www` back to the
apex. Only non-root paths looped — `vercel.json`'s `/:path*` does not match the
bare root — so the homepage still resolved and the outage looked partial.

Vercel's Domains tab requires an explicit direction per hostname, so a host
rule in `vercel.json` can only agree redundantly or conflict catastrophically.
The `www` rules were removed. The one surviving host rule is
`blomblog.com` → `906dashboard.com`, which cannot loop because
`906dashboard.com` never redirects back.

## Cleanup, once things have been stable a week

- Delete `sites/906/.htaccess` and `sites/upnorth/.htaccess` — inert on Vercel,
  and already excluded from deployment via `.vercelignore`
- Raise the IONOS TTLs back to 3600 if they were lowered
- Decommission the IONOS web hosting (keep the DNS zone and mailboxes)
- `archive/` can stay in the repo; it is outside both site roots

## Why `cleanUrls` is off

`sites/*/vercel.json` sets `"cleanUrls": false` deliberately. Turning it on
makes Vercel 301 `/waterfalls.html` → `/waterfalls`. Every canonical tag,
sitemap entry, RSS link and inbound link on both sites uses the `.html` form,
so enabling it would invalidate the entire indexed URL set for a cosmetic gain.
Leave it off.

---

## The current Apache host

`sites/906/.htaccess` and `sites/upnorth/.htaccess` are kept so the sites can
still be deployed to IONOS during the transition. They are inert on Vercel.

`sites/906/.htaccess` now returns 404 for `*.md`, `workflows`, `.env` and
`tools/`|`backup/`. This closes a live exposure — `CLAUDE.md`, `SKILL.md`,
`reference.md` and the `workflows` archive were all returning 200 in production.
**Upload that file to IONOS to close it now**, independent of the Vercel work.

Once DNS is fully cut over and verified, both `.htaccess` files can be deleted.

---

## The Cloudflare Worker

`tools/mdot-proxy/` — one Worker serving both sites at
`https://up906-mdot-proxy.blomblog.workers.dev`:

| Endpoint | Purpose |
|---|---|
| `/events` | MDOT incidents & construction (no CORS header upstream) |
| `/buoys` | NDBC wave height / water temp (no CORS in most browsers) |
| `/gas` | EIA weekly Midwest fuel averages (**needs an API key**) |

`?region=nlp` switches any endpoint to the Northern Lower Peninsula set;
default is `up`.

`/events` and `/buoys` exist because those upstreams lack CORS headers.
`/gas` exists for a different reason: EIA is CORS-friendly but key-gated, and
a key used from client-side JS is published in page source. It now lives as a
Worker secret.

### Rotating the EIA key

The key is a Worker secret, so rotating it needs no site deploy:

```bash
cd tools/mdot-proxy
npx wrangler secret put EIA_API_KEY   # paste the new key when prompted
npx wrangler deploy                   # only if worker.js also changed
```

Never put it in `wrangler.toml` — that file is committed.

**The current key should be rotated.** It was live in both `index.html` files
for weeks and remains in this repository's git history, so it must be treated
as compromised. Get a new one at https://www.eia.gov/opendata/register.php
and run the command above. It is a free key with no billing attached, so the
exposure is rate-limit abuse rather than cost, but rotating is a two-minute job.

## Aurora alerts (second Worker)

`tools/aurora-alerts/` — signup storage and the conditional alert sender at
`https://aurora-alerts.blomblog.workers.dev`, backed by a D1 database and two
daily cron triggers. Full detail in that folder's README.

Kept separate from `up906-mdot-proxy` deliberately: the proxy is public,
read-only and load-bearing for both dashboards' live data; this one holds
subscriber PII and an email key.

**Sends only when both gates open for a subscriber's own region** — forecast Kp
above that region's threshold (5 for the UP, 6 for Up North, matching each
site's own aurora page) *and* at least one of its five viewing spots under 60%
cloud. 18-hour per-region cooldown.

**Outstanding before it can send:**

1. `npx wrangler secret put RESEND_API_KEY` in `tools/aurora-alerts/`
2. Verify `alerts.906dashboard.com` and `alerts.upnorthdashboard.com` in
   Resend, adding its records at IONOS. **Subdomains, not the root domains** —
   see the README for why this protects the existing IONOS mail.
3. **Deferred by decision (2026-08-23): the CAN-SPAM postal address.**
   `POSTAL_ADDRESS` is unset, so alert and confirmation footers omit the line.
   The system runs fine without it and the current three subscribers are all
   the owner's own addresses, so real-world exposure is nil — but it should be
   set before the list grows beyond that. Needs a street address, a
   USPS-registered PO Box, or a commercial mail receiving agency box; an email
   address does not satisfy the requirement. Set it in
   `tools/aurora-alerts/wrangler.toml` under `[vars]` and redeploy. Every cron
   run logs a warning while it is unset.

Everything else is deployed, verified end to end and **sending live**:
validation, honeypot, double opt-in, unsubscribe, admin auth, the NOAA fetch,
the cloud gate, the subscriber query, and real delivery through Resend from
both verified domains. Steps 1 and 2 above are complete.

### Deploying Worker changes

```bash
cd tools/mdot-proxy
npx wrangler deploy
```

Verify afterwards:

```bash
for p in /events /buoys /gas; do
  echo "$(curl -s -o /dev/null -w '%{http_code}' https://up906-mdot-proxy.blomblog.workers.dev$p)  $p"
done
```

