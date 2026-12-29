# 58A5LE / V0000.09.60A.Q0707 — external launcher + one-shot uid-0 root (MTK9603)

**Status:** measured on the unit, 2026-12-29. Pairing, the external launcher
lane, the fetcher write primitive, the FaaS exec primitive, the superwatch
install socket and **one-shot uid-0 code execution** are all verified. Boot
persistence and an interactive shell were **not** attempted (owner chose to
stop at proof). Everything written during the session was removed afterwards.

> **Applies to `58A5LE` on `MTK9603`,
> VIDAA `U09.60`, firmware `V0000.09.60A.Q0707`.** This is the same firmware
> string documented for [`43A5LE`](../../43A5LE/V0000.09.60A.Q0707/README.md)
> (launcher only) and [`55U67LEVS`](../../55U67LEVS/V0000.09.60A.Q0707/README.md)
> (one-shot root). Region was not read (`Hisense_GetRegion()` not called); the
> set is an EU unit (German UI, HD+/MagentaTV/ARD/ZDF inventory).

> **Measured by the owner in an AI-driven session.** Research frame: own TV,
> LAN-local, verified boot untouched, no `/OAD`, no writes to read-only mounts,
> no boot hook, no persistence.

## Device fingerprint

| Field | Value |
| --- | --- |
| Model | 58A5LE |
| SoC | MediaTek MTK9603 |
| VIDAA OS | U09.60 |
| Firmware | `V0000.09.60A.Q0707` |
| Browser | Chromium 111 (`Odin/111.5563.5.1`), `armv7l` |
| UA | `...Chrome/111.0.0.0 Odin/111.5563.5.1 Safari/537.36 Model/VIDAA-MTK9603 VIDAA/9.0(Hisense;Sm...` |

## Pairing — works

- Certificate: `res/El.p12` (2565 bytes, `CN=VidaaAppAndroidV01`) from the
  official `com.universal.remote.multi` APK **1.09.05.001.0**. (The sibling
  55U67LEVS used `res/raw/client_mobile_android.p12` from 1.09.06.003.1; either
  genuine 2024 keystore completes the TLS handshake on this build.)
- `server/pair.py`, `modern` profile, **colon-formatted uppercase MAC**, PIN
  from the TV. Access token valid 2 days, refresh 30 days.

## External launcher lane — works

- The external alvidaa server (RemoteNow MQTT on `36669`) drives the TV; the
  home page is served from a LAN host and opened in the TV's web runtime. A
  custom clean-home view runs and lists live apps/inputs via the bridge.
- **Launch shape that works:** the built-in **Browser (appId 16, storeType
  100)** with a `url` override, published to `ui_service/launchapp`. A custom
  `appId` (`vidaa-recon`) is silently ignored on this build, matching 43A5LE.
  Opening the home page through an unused installed web-app entry (e.g.
  `Public value`, appId 2081) delivers D-pad key events to the page instead of
  the browser's pointer mode.
- The home watcher relaunches the page when the TV reports
  `statetype == remote_launcher` (HOME press), with the ~1–2 s stock-home
  flash inherent to this lane.
- **Display:** the web runtime reports 1920×1080 at devicePixelRatio 1 — the
  page is drawn at 1080p and scaled to the 4K panel, so 4K page assets add no
  detail.

## Root chain — one-shot uid 0, verified

Same chain as the sibling 55U67LEVS, confirmed independently on this unit:

| Step | Evidence |
| --- | --- |
| Bridges present in the TV browser | `typeof vowOS === "object"`, `vowOS.service.syncExecute` a function, `HiUtils_createRequest` a function |
| `basic/fetcher` starts | `wss://localhost:9888` open + start accepted |
| Fetcher writes as uid 314 | `fetchFile` → `{ret:true,"download finished"}` into `/APPS/pkgs/tv.vidaa.jsservice.basic/CHA/functions/fetch/` |
| FaaS exec | `POST /function/basic/fetch/<name>` ran a module as **uid 314, gid 314, groups include 616**, `execPath /APPS/pkgs/tv.vidaa.app.phoenix/CHA/bin/phoenix` |
| `/var/local` writable by uid 314 | write/read/unlink all `true` |
| superwatch socket | `/var/run/superwatch_socket` `mode 660 uid 0 gid 616`; reachable from uid 314 (gid 616 present); command `85` → reply `<sid>:0` |
| opkg accepts the package | control with numeric `AppId`, `AppName`, **`Architecture: all`**, and a non-empty `data.tar.gz`; superwatch command `82` → reply `<sid>:0`, `ipk_install_status` `step:finish` |
| **postinst as uid 0** | **`Uid: 0 0 0 0`, `CapEff: 000001ffffffffff`** written by the package postinst |
| Clean uninstall | vendor `/usr/local/scripts/ipk_uninstall.sh <sid> <pkg>` deregistered both test packages; `pkgAppInfo.json` left with no trace |

### Build/install notes measured on this unit

- There is **no `/etc/opkg.conf`** and no standard opkg status DB path; the
  install goes through `/usr/local/scripts/ipk_install.sh`, which calls a
  patched `opkg --force-reinstall install`. With no arch list configured,
  **`Architecture: all`** is accepted.
- The patched `opkg` requires `AppId` and `AppName` in the control file and a
  non-empty `data.tar.gz` (an empty data set fails with "Failed to extract
  data files"; a missing `AppId` fails `install_app_configs`).
- superwatch framing: 4-byte little-endian length + `<session>:<command>:<session>[;args…]`;
  reply `<session>:<rc>`. Command `82` installs (`ipk_path;pkg_name;options`),
  the uninstall wrapper `ipk_uninstall.sh` takes `<session_id> <pkg_name>`.
- `/tmp/ipk_install_result` / `_status` are chown 314:314, so the result is
  readable back from the FaaS worker (uid 314).

## Not attempted

- **Boot persistence** (a `serviceList.json` / boot-hook append, or any
  autostart) — deliberately out of scope.
- **Interactive root shell** (dropbear / telnet).
- **Native Home replacement** inside the VIDAA runtime.
- EDID / factory writes.

## Reversibility

Nothing persistent was written. The two proof packages were removed through
the vendor's own uninstall path, every staged file (IPKs, FaaS modules, proof
and probe outputs) was deleted, `pkgAppInfo.json` carries no entry, and the
service's `functions/fetch/` directory is back to its three stock files. The
only residue is a handful of lines in `/tmp` (tmpfs, cleared on reboot). The
TV returned to normal operation (external launcher + watcher).

## Hardening / persistence surface (recon 2026-12-29, read-only)

Measured as uid 314 to assess whether one-shot root could be made persistent.
The result: this build is on the **hardened** end, and the proven easy hook is
closed.

| Fact | Value |
| --- | --- |
| `/var/local` mount | `ext4 rw,nosuid,nodev,**noexec**,seclabel` (p49) |
| `/APPS` mount | `ext4 rw,nosuid,nodev,seclabel` — **exec allowed** (p54) |
| `/config` mount | `ro,nosuid,nodev,noexec` (p25) |
| SELinux | **enforcing** (`/sys/fs/selinux/enforce` = `1`); page/worker context `user_u:object_r:hs_system` |
| exec test, `/var/local` | **blocked** — `bad interpreter: Permission denied` (noexec) |
| exec test, `/APPS` | **ran** (`RAN_APPS`) |
| `/etc/rc.local` | absent |
| `/etc/rc.d/rc.local` | present, but only sets up `/dev/shm` tmpfs dirs + loads SELinux policy; does **not** source anything from `/var/local` or `/APPS` |
| `/etc/init.d/rcS` | standard init (PFM, OTA flag, `mount -a`); on the read-only system partition |
| `/var/local/otaTest.sh` and `.bak` | absent (unit never hooked) |
| `autorun_root.sh` | starts stock services incl. `startgui.sh`; in `/usr/local/scripts` (not user-writable) |

**Consequence:** the `rc.local → /var/local/otaTest.sh` persistence used on
MTK9602 builds is **dead here** — `/var/local` is `noexec` and `rc.local`
never calls it. With **SELinux enforcing** (the sibling 43E7DS MTK9603 shows
the same noexec + enforcing combo blocking the browser-hook chain), persistent
root is not a known-good recipe on this build; it would require SELinux-aware
exploitation. `/APPS` is writable+executable, but the boot-time invokers that
would run code from it are on read-only, SELinux-guarded partitions. The
owner's clean-home runs fine via the **External Launcher**; persistence was not
pursued.
