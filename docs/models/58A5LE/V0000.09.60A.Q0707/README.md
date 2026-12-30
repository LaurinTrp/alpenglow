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

## Not achieved / not attempted

- **Durable boot persistence** — *attempted via the PFM eval chain (below) and
  not achieved* on this build.
- **Interactive root shell** (dropbear / telnet) — not reached.
- **Native Home replacement** inside the VIDAA runtime — not attempted.
- EDID / factory writes — not attempted.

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

## Persistence research — DebugPowerup / PFM eval chain (2026-12-30)

The one root-persistence surface that survives this build's hardening (noexec
`/var/local`, SELinux enforcing) is the vendor's own PFM boot-debug framework.
Confirmed by reading the unit's `start-kilby.sh` and `pfm-manager.sh`:

- `start-kilby.sh` runs as **root at every boot**. If `/var/local/DebugPowerup`
  exists it calls `pfmDebug`, which — when `/var/local/pfmParse/PFMCheck`
  exists — runs `bash /usr/local/scripts/pfm-manager.sh &` (backgrounded).
- `pfm-manager.sh` `getPFMCheck()` / `getPlatform()` do a literal
  **`eval "$line"`** over every line of `PFMCheck` and `Data/platform.txt`.
  This executes attacker-controlled shell **as root**, in the vendor's own
  (SELinux-allowed) domain, reading file *contents* (so `noexec` does not
  apply). On the `continue`/`pfmAutorun` path there is no `reboot`; when
  `runCount >= runMaxCount` it self-wipes (`rm -rf /var/local/pfmParse` + the
  `DebugPowerup` flag).

**One-shot boot root — verified.** A gate planted with `runCount=99`,
`runMaxCount=1` and a payload line ran at boot and wrote a root-owned proof:
`Uid: 0 0 0 0`, `CapEff: 000001ffffffffff`, at `/proc/uptime` **≈1.44 s**. The
gate then self-wiped; the TV booted normally. Fully reversible.

**Durable persistence — attempted, not achieved.** Three designs each hit a
distinct early-boot obstacle:

1. A detached supervisor daemon (re-planting the gate every 30 s) is **reaped
   within milliseconds** at boot — `setsid` via `busybox` did not keep it
   alive (standalone `setsid`/`nohup` absent; busybox provides them).
2. A dead-man canary placed on `/APPS` fired falsely because **`/APPS` is not
   mounted yet** when `pfm-manager` runs this early; `pfm-manager` reads
   `/var/local`, which is mounted.
3. Moving all state to `/var/local` with an inline payload and an
   `exit 0`-before-self-wipe line still ended each boot with no proof and the
   gate wiped — i.e. the canary read or the `eval`'d `exit 0` does not behave
   at this boot stage as in an ordinary shell. Unresolved.

**Safety observed throughout:** `pfm-manager` is backgrounded (cannot hang the
boot); the gate self-wipes on the `runCount >= runMaxCount` path; the gate flag
is removable by the unprivileged (uid 314) FaaS lane, which stays reachable
because the TV always boots. Every attempt left the unit booting normally, and
all gate/proof/canary files were removed afterward (nothing left on the TV).

**Open question for a future session:** whether an `eval`'d `exit 0` in
`PFMCheck` actually terminates `pfm-manager` before its self-wipe at this boot
stage (a single-shot proof written to `/APPS`, which is readable, would settle
it), or whether durable persistence needs registering as a vendor-tracked
service instead. No boot hook, shell, or native-UI change was installed.

