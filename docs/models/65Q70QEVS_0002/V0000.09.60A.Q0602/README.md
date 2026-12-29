# 65Q70QEVS_0002 — V0000.09.60A.Q0602 (65Q70QEVS_0002)

- **Model:** 65Q70QEVS_0002
- **Firmware:** V0000.09.60A.Q0602 (65Q70QEVS_0002)
- **SoC:** MTK9618 (aarch64 kernel 5.4.302, 32-bit ARM userland)
- **Region:** EU (country not probed)
- **VIDAA OS:** U09.60
- **Browser:** Chromium 111
- **Reported by:** gh:MacRib

## Root chain (verified)

Same family as the 65A85QEVS / 55U65QEVS reports on this firmware id
(`ipk-post-install`): FaaS `fetcher.fetchFile` writes an IPK as uid 314,
`superwatch` commands 83 (uninstall) / 82 (install) on
`/var/run/superwatch_socket` run `opkg`, and the package's `postinst` runs
as uid 0 with full capabilities (`CapEff` all bits set). Verified with a
proof-and-revert cycle before anything was made persistent: the postinst
wrote three marker files, their presence and ownership were checked, then
the package was removed and the files' absence re-checked — no state left
on the unit from this step.

Root shell: a static, key-only **Dropbear** on TCP 2222, not the vendor
Node runtime shell other reports reused on :8008. iptables is RAM-only on
this build, so the accept rule for 2222 is re-applied by the same
boot-time script that starts Dropbear (see Persistence).

## Persistence (verified, one real reboot)

Same mechanism as the 55U65QEVS report (`vendor-servicelist-persistence`):
a `BaseService` subclass dropped into the vendor's own js-service package
mount, plus one entry appended to its `serviceList.json`. Differences
found on this unit, worth recording for the next report on this firmware
family:

- The active channel directory on this unit is literally named `current`
  (not `CHA`/`CHB` as on other reported units) —
  `/APPS/pkgs/tv.vidaa.jsservice.basic/current/services/`.
- The environment variable the service process needs
  (`ROOT_BASIC_JS=/APPS/pkgs/tv.vidaa.jsservice.basic/current`) was not
  guessable from the directory layout alone; it was read out of
  `/proc/<phoenix-pid>/environ` on the running vendor process. Hard-coding
  a path instead of reading this variable is a likely source of silent
  failures on other units of this firmware.
- Confirms the 55U65QEVS finding that the service directory must contain
  a `package.json` or the manager's constructor throws and silently drops
  the service.

Persistence was confirmed once across a real power cycle (owner-approved
reboot): the checksummed boot script ran again, Dropbear came back up on
2222, and the `serviceList.json`/service-directory checksums matched the
installed state exactly.

## Removal (verified)

Two teardown paths exist and were both exercised: an SSH command that
undoes the `serviceList.json` entry and deletes the service directory, and
a browser-only path that does not require the SSH shell to already work.
Checksums of the touched files were taken before the first change and
compared after removal.

## Not attempted on this unit

The native-Home / DirectFB lanes (`native_home`, `directfb`) were not
tried here — the goal on this unit was terminal/SSH/firewall access, not
replacing the vendor Home UI. Left `untested` in the inventory row rather
than guessed.

## What this guide includes and leaves out

| Included | Left out |
| --- | --- |
| model fingerprint, firmware constants, and `current` / `ROOT_BASIC_JS` findings | packaged IPK payloads and `postinst` scripts |
| the root and persistence chains at the architecture level | the exact arming sequence and persistence service source |
| proof-and-revert, cold-boot, and teardown verification evidence | turnkey arming scripts, Dropbear binary, SSH keys, and unit identifiers |

See the repository's [publication policy](../../../DISCLOSURE.md).
