# dns-sinkhole — kill the VIDAA "update available" popup without breaking the apps

A tiny DNS forwarder that blocks **only** the VIDAA software-update servers, so the
"Ein neues Software-Update ist verfügbar" popup never fires — while the App Store,
Disney+ and everything else keep working.

## Why this exists

On a 58A5LE running the Alpenglow clean-home, the VIDAA software update is a **risk,
not a nuisance**: the update ships a new `operationui` bundle, so installing it (or
letting it auto-install overnight) **reverts the clean-home `app.js` swap** back to
the stock launcher.

The blunt fix — blocking the update's **IP** `131.189.69.51` — **breaks the App Store
and Disney+**, because that IP is a shared CDN host that *also* serves
`app-tv.vidaahub.com` (the app platform). Learned the hard way.

## The fix: a narrow DNS sinkhole

**DNS filtering is per-hostname, not per-IP.** The CDN routes by Host/SNI, so
sinkholing just the update *hostnames* leaves the app-platform hostnames (on the same
IP) resolving normally. The exact update-check domains, found by logging the TV's DNS
and triggering a check:

| Hostname | Role | Action |
| --- | --- | --- |
| `ota-tv.vidaahub.com` | update check — queried 4× at the moment of the check | **NXDOMAIN** |
| `upgrade-plc-tv.vidaahub.com` | update payload server | **NXDOMAIN** |
| `app-tv` · `member-ui` · `appstore-vidaa` · `drm-vss` · `auth-vss` | app platform / DRM | **left resolving** |

Verified: with the sinkhole on, `ota-tv` → NXDOMAIN while `app-tv` still resolves to
`131.189.69.51` — same IP, opposite outcome, because the filter is per-hostname.

## Install (on the companion box, e.g. `192.168.0.10`)

`dns-sinkhole.py` is a ~90-line UDP+TCP forwarder. Edit `UPSTREAM` (your router) and
`BLOCK` at the top if needed, then:

```sh
sudo mkdir -p /opt/dns-sinkhole
sudo cp dns-sinkhole.py /opt/dns-sinkhole/
sudo cp dns-sinkhole.service /etc/systemd/system/
sudo systemctl enable --now dns-sinkhole      # auto-starts on box boot
```

Point the **TV's DNS** at the box (TV → Network → manual IP):

- **DNS 1:** the box (e.g. `192.168.0.10`)
- **DNS 2:** the router (e.g. `192.168.0.1`) — fallback

The TV queries DNS 1 first and only falls back to DNS 2 if the box is unreachable, so
**if the box is ever off the TV stays fully online** — you just get the popup back
until the box returns. Nothing ever breaks.

## Verify

```sh
nslookup ota-tv.vidaahub.com   127.0.0.1   # -> NXDOMAIN
nslookup app-tv.vidaahub.com   127.0.0.1   # -> still resolves
nslookup disneyplus.com        127.0.0.1   # -> still resolves
```

On the TV: Settings → Software update → "search for update" should now find nothing;
App Store + Disney+ still open.

## If VIDAA changes the update domain

Set `BLOCK = set()` (empty) → the script becomes a pure **logging forwarder**. Point
the TV's DNS at the box, trigger a check, and read `/var/log/dns-sinkhole.log` for the
`*.vidaahub.com` domain queried at that moment (distinct from the telemetry `*-jrnl-*`
and the app `app-tv` / `member-ui` ones). Add it to `BLOCK` and
`systemctl restart dns-sinkhole`.

## Alternative: block it at your router or a Pi-hole (no box)

The block is just two hostnames, so **anything that does DNS-level domain blocking**
can do it instead of the box — then the box isn't needed at all:

- **Pi-hole / AdGuard Home:** add `ota-tv.vidaahub.com` and `upgrade-plc-tv.vidaahub.com`
  to the blocklist. Clean and whole-network.
- **Your router**, *if* it has a DNS-level "website blocking" / parental-control /
  URL-filter feature (look for *Kindersicherung*, *Website-Sperre*, *Zugriffskontrolle*
  or a static-DNS entry): add the same two domains, then test (block → re-trigger the
  update check → should find nothing). **Caveat:** a router filter that only inspects
  plain HTTP will *not* catch the check (it's HTTPS) — it has to block at the **DNS**
  level (the domain stops resolving), exactly like this script. Many consumer routers
  don't offer per-domain DNS blocking; if yours doesn't, keep the box or use a Pi-hole.

## Reversibility

- TV DNS back to **Auto/DHCP** → the box is out of the loop entirely.
- `sudo systemctl disable --now dns-sinkhole` → the box resolves normally again.

No TV root, no firmware change — the clean-home is independent of all this.
