# Alpenglow — a native clean-home for Hisense VIDAA TVs

A **native, no-flash clean-home launcher** that replaces the stock VIDAA home
screen directly inside the TV's own SystemUI — your apps, inputs and clock on a
calm time-of-day mountain backdrop that shifts from sunrise to midday to sunset
to night, like the *alpenglow* on the peaks — with no sponsored tiles,
recommendation rows, or stock-home flash on boot.

This fork is focused on my own **Hisense 58A5LE** (VIDAA U09.60, firmware
`V0000.09.60A.Q0707`, MediaTek MT9603). It builds on
[carteakey/alvidaa](https://github.com/carteakey/alvidaa).

> **Own-TV-only, LAN-local, fully reversible.** No DRM circumvention. The
> launcher is installed by a supervised swap of the stock `operationui` bundle,
> with a first-frame crash fallback and a `rollback` kill-switch.

## Screens

**Home** — favourite apps, clock and a time-of-day wallpaper; hold OK on an app to edit.

![Apps home on the Hisense 58A5LE native clean-home](docs/screenshots/apps.jpg)

**Eingänge** — inputs and sources, each with a live "● Verbunden" connection status.

![Inputs screen with live connection status](docs/screenshots/inputs.jpg)

**Fernseher** — TV settings, all apps, home customisation and the launcher settings.

![TV menu screen](docs/screenshots/tv.jpg)

**Alle Apps** — installed apps in a grid, favourites first; hold OK to hide an app (the ♥ remote button toggles favourites). An **Ausgeblendet** tile opens the hidden apps.

![All apps grid, favourites first, with the Ausgeblendet tile](docs/screenshots/all-apps.jpg)

**Ausgeblendet** — hidden apps; press OK to bring one back. Unused VIDAA tiles and the App Store start here.

![Hidden apps view](docs/screenshots/hidden.jpg)

**Edit mode** — pick up a dock app and move it (◀ ▶); OK saves.

![Dock edit mode](docs/screenshots/edit.jpg)

**Einstellungen** — one screen for the screensaver, scene variety, wallpaper mode and reset favourites; the three tabs stay clean.

![Settings screen](docs/screenshots/settings.jpg)

**Screensaver** — after a few minutes idle, an ambient clock drifts over the wallpaper.

![Idle screensaver with a drifting clock over the wallpaper](docs/screenshots/screensaver.jpg)

## Features

- **Time-of-day wallpapers** — one mountain scene in four lightings (sunrise,
  midday, sunset, night) that switches automatically as the clock advances.
- **Favourites dock** — your chosen apps with real icons, kept centred (equal
  margins) however many you keep.
- **Hold-to-edit** — press and hold OK on a dock app to enter edit mode, then
  reorder with ◀ ▶; the layout is saved to the home.
- **Alle Apps** — the full grid of installed apps, favourites first then
  alphabetical; hold OK to hide an app, OK on the *Ausgeblendet* tile to manage
  hidden apps.
- **Hide apps** — keep the grid and dock to what you use; hidden apps (unused
  VIDAA tiles, the App Store) move to the *Ausgeblendet* tile and return with one
  press.
- **Remote shortcuts** — the ♥ (heart) button toggles the focused app's
  favourite, the Source button jumps to Eingänge, the Apps button opens Alle Apps.
- **Inputs** — TV then HDMI 1–3 first, plus AV, AirPlay, screen / content /
  music sharing, each showing whether something is connected.
- **Wake to home** — returns to the Apps screen when the TV wakes from standby.
- **Idle screensaver** — after a few minutes idle, the UI fades to a drifting
  clock over the wallpaper (burn-in safe), optionally cycling the four scenes;
  any key dismisses it.
- **Settings** — one *Einstellungen* screen (screensaver delay, scene variety,
  wallpaper mode, reset favourites), so the three tabs never grow.
- **No stock-home flash** — the launcher *is* the home bundle, so it loads
  directly on boot instead of bouncing through the stock home.

German UI, 1080p, tuned for the TV's Cobalt / SystemUI runtime.

## How it works

The launcher is a single self-contained bundle that replaces the stock
`operationui` launcher `app.js`:

- [`tools/launcher-host/native-cleanhome.js`](tools/launcher-host/native-cleanhome.js)
  — the launcher itself (tabs, dock, Alle Apps, edit mode, time-of-day
  wallpapers, standby wake).
- [`tools/launcher-host/build-native-cleanhome.cjs`](tools/launcher-host/build-native-cleanhome.cjs)
  — bakes the four wallpapers into the bundle as inline assets.
- [`tools/launcher-host/switch-home-58a5le.sh`](tools/launcher-host/switch-home-58a5le.sh)
  — supervised SystemUI swap with a first-frame fallback and a `rollback` path.

The persistent root shell + SSH foundation that makes a native swap possible on
the 58A5LE is written up in the model report
([carteakey/alvidaa#247](https://github.com/carteakey/alvidaa/pull/247)).

## Related

- [**nineodernein/hisense-vidaa-clean-home**](https://github.com/nineodernein/hisense-vidaa-clean-home)
  — another Hisense VIDAA clean-home project.

## Credits

A fork of [**carteakey/alvidaa**](https://github.com/carteakey/alvidaa) — see the
upstream project for the external launcher, the full multi-model compatibility
work, and the documentation. Same licence; see [LICENSE](LICENSE).
