# 58A5LE — Gateless Clean‑Home Deploy (no‑persistence route)

Owner's Hisense **58A5LE / V0000.09.60A.Q0707** (MTK9603). This is the route that
installs the native Clean‑Home **without leaving a persistent root channel**, and how
to push an updated UI later.

---

## TL;DR — why gateless

Our persistent‑root mechanism is the **PFM "debug‑powerup" boot‑eval gate**
(`/var/local/DebugPowerup` + `/var/local/pfmParse/PFMCheck` + `…/Data/platform.txt`).
At boot the vendor `pfm-manager` evals `PFMCheck` as root — that's the root primitive —
but the same debug‑powerup boot path **breaks the VIDAA App Store and Disney+** (and other
cloud/DRM‑gated apps). Everything else (Netflix, Prime, YouTube, ZDF, Crunchyroll, inputs)
keeps working. It is **not** DNS, not the OTA block, not firmware — it is the gate itself.
Proven by removing the gate (no factory reset) and watching the apps recover.

The Clean‑Home does **not** need persistence: it is a **durable `app.js` file swap** on a
writable `/APPS` partition that the vendor never reverts on a normal boot. So the route is:

> **root transiently → swap `app.js` → strip the gate → reboot.**

End state: **Clean‑Home + working App Store/Disney+ + nothing of ours running.**

---

## The pieces

| Thing | Where |
| --- | --- |
| Companion box (LXC "alvidaa") | `root@192.168.0.10`, SSH key `~/.ssh/alvidaa_ed25519`; `alvidaa` systemd service; serves files + FaaS harnesses on **:8770** |
| TV | DHCP (last **192.168.0.185**); MAC **C4:08:26:98:AD:D8** — constant across reboots/factory reset |
| Root channel after re‑root | **`:8008` Node "rshell"** only. **Dropbear `:2222` is NOT installed by the plant** (a factory reset wipes `/APPS/.alvidaa_ssh`). Drive everything through `:8008`. |
| `:8008` client | `scratchpad/rsh.py` → `python3 rsh.py <tv-ip>` reads a script on stdin, or `python3 rsh.py <tv-ip> "<cmd>"`. Lives on the box at `/tmp/rsh.py`. |
| Exploit (FaaS plant) | container `/opt/alvidaa/launcher/faas-plant.js` → delivered with `/api/open?url=…/plant.html`, result read from `/api/recon`. Arms the gate as uid 314; **root only materialises at the next boot.** |
| Pairing | `pair.py` needs `TV_MAC=C4:08:26:98:AD:D8` in env, else the client_id is malformed (rc=135 "outdated app"). Shows a 4‑digit PIN on the TV (~30 s window; write it to `server/keys/.pin`). |

---

## Gotchas (read before every deploy)

- **Channel: CHA vs CHB.** `operationui` ships two channel dirs. After a **factory reset** the
  active one is **CHA** (`.../operationui/current -> CHA`); after an **OTA update** it is **CHB**.
  They are **different launcher bundles** with different stock hashes. **Always build on the
  current channel's stock.**
  - app.js path: `/APPS/pkgs/tv.vidaa.app.operationui/<CH>/apps/launcher/js/app.js`
  - CHA stock md5 `69213fadf3c9ca788ca1ca4ade8d05ed` (sha256 `82b72b6f26…`), 318166 B
  - CHB stock md5 `45626039103fb60060618545dba6f0f5` (sha256 `5c9e0ae…`), 323476 B
  - Check live: `.../operationui/` — look at the `current ->` symlink and `md5sum` the app.js.
- **`svc.sh` is SELinux‑locked.** Even uid 0 gets `kill: Permission denied` on the running
  supervisor. **Don't fight it** — a reboot kills it and the vendor `pfm-manager` wipes
  `pfmParse` + `DebugPowerup` at boot; without `PFMCheck` the gate can't re‑fire. What matters
  is that **`/var/local/pfmParse` and `/var/local/alvidaa` are gone** before the final reboot.
- **Build output must stay private.** `build-native-cleanhome.cjs` refuses any output path not
  under `firmware/` or `/tmp/` (vendor bytes never enter git). Stock bases live under
  `firmware/58a5le/…` (gitignored).
- **One MQTT server per TV** (the box's `alvidaa` service). Don't run a second.
- The companion box is **required for the re‑root** (delivers the exploit, does pairing, serves
  the candidate). It can be powered off between deploys.
- **No stock‑home flash:** the Clean‑Home *is* `operationui`'s `app.js`, so it is the first and
  only thing the launcher renders.

---

## Route A — first install (bare/stock TV → Clean‑Home)

This is what was run on 2026‑12‑31 after a factory reset (channel **CHA**). Replace `TV=…`
with the TV's current DHCP address, and the channel/hashes if it is on CHB.

```sh
BOX="root@192.168.0.10"; KEY=~/.ssh/alvidaa_ed25519
TV=192.168.0.185              # the TV's current IP (check the router / Settings)
SC=/path/to/scratchpad        # working dir for rsh.py, screenshots, candidate
```

### 0. Build the candidate on the current channel's stock (laptop)
If you already have the channel's stock under `firmware/58a5le/…`, skip the grab.
```sh
# (only if you need the stock: grab it over an EXISTING :8008 root session)
#   python3 rsh.py $TV '/usr/local/bin/busybox base64 /APPS/pkgs/tv.vidaa.app.operationui/CHA/apps/launcher/js/app.js' \
#     | grep -E '^[A-Za-z0-9+/]+={0,2}$' | tr -d '\n' | base64 -d > firmware/58a5le/operationui-cha/apps/launcher/js/app.js

STOCK=firmware/58a5le/operationui-cha/apps/launcher/js/app.js
OUT=firmware/58a5le/candidate-cleanhome-cha.js
SHA=$(shasum -a 256 "$STOCK" | awk '{print $1}')
node tools/launcher-host/build-native-cleanhome.cjs "$STOCK" "$OUT" "$SHA"   # -> prints md5/sha
```

### 1. Pair (only if the token is stale, e.g. after a factory reset)
```sh
ssh -i $KEY $BOX "echo -n $TV > /opt/alvidaa/server/.host; \
  sed -i 's/192\.168\.0\.[0-9]*/'$TV'/g' /etc/systemd/system/alvidaa.service.d/override.conf; \
  systemctl daemon-reload; systemctl restart alvidaa"
# trigger the PIN, then feed it back:
ssh -i $KEY $BOX "cd /opt/alvidaa/server; rm -f keys/.pin; \
  env TV_MAC=C4:08:26:98:AD:D8 nohup venv/bin/python pair.py $TV >/tmp/pair.log 2>&1 & sleep 6; cat /tmp/pair.log"
#   -> PIN shows on the TV; within ~30 s:
ssh -i $KEY $BOX "echo -n <PIN> > /opt/alvidaa/server/keys/.pin; sleep 7; tail -3 /tmp/pair.log"
ssh -i $KEY $BOX "systemctl restart alvidaa"      # load the fresh token
```

### 2. Stage the candidate + switch script on the box (served at :8770)
```sh
scp -i $KEY firmware/58a5le/candidate-cleanhome-cha.js    $BOX:/opt/alvidaa/launcher/candidate-cleanhome-cha.js
scp -i $KEY tools/launcher-host/switch-home-58a5le-cha.sh $BOX:/opt/alvidaa/launcher/switch-home-58a5le-cha.sh
```

### 3. Re‑root — arm the gate
```sh
ssh -i $KEY $BOX "curl -s -G http://127.0.0.1:8770/api/open \
  --data-urlencode url=http://192.168.0.10:8770/plant.html; sleep 14; curl -s http://127.0.0.1:8770/api/recon"
#   -> want  "err":[]  and  gate:{...all true}
```
**→ Power‑cycle the TV** (unplug ~10 s). **The App Store/Disney+ break here — expected.**
Wait ~90 s for `:8008` (the gate's inline‑wait waits for `/APPS` to mount). Verify:
```sh
ssh -i $KEY $BOX "python3 /tmp/rsh.py $TV 'id -u; /bin/pidof SystemUI'"   # -> 0 and a pid
```

### 4. Swap via `:8008` (stage kit → supervised SystemUI restart)
Push `rsh.py` to the box first (`scp -i $KEY scratchpad/rsh.py $BOX:/tmp/rsh.py`, recv‑timeout ≥120).
Run this **on the box** through `rsh.py $TV` (stdin):
```sh
BB=/usr/local/bin/busybox; PX=/APPS/pkgs/tv.vidaa.app.phoenix/CHA/bin/phoenix
D=/var/local/alvidaa; NH=$D/native-home
A=/APPS/pkgs/tv.vidaa.app.operationui/CHA/apps/launcher/js/app.js
WANT=<candidate md5 from step 0>
$BB mkdir -p $NH/backup
$BB cp -p "$A" "$NH/backup/app.js.stock"                 # stock backup (app.js is still stock)
$BB cat > $D/dl.js <<'JS'
const h=require("http"),fs=require("fs");const u=process.argv[2],o=process.argv[3];
h.get(u,r=>{if(r.statusCode!==200){console.log("HTTP "+r.statusCode);process.exit(1);}const f=fs.createWriteStream(o);r.pipe(f);f.on("finish",()=>{f.close();console.log("dl-done");});}).on("error",e=>{console.log("err "+e);process.exit(1);});
JS
$PX $D/dl.js http://192.168.0.10:8770/switch-home-58a5le-cha.sh $NH/switch-home.sh; $BB chmod 700 $NH/switch-home.sh
$PX $D/dl.js http://192.168.0.10:8770/candidate-cleanhome-cha.js $NH/candidate-native-home.js
GOT=$($BB md5sum $NH/candidate-native-home.js | $BB awk '{print $1}'); [ "$GOT" = "$WANT" ] || { echo MISMATCH; exit 1; }
$BB chmod 600 $NH/candidate-native-home.js; printf '%s\n' "$GOT" > $NH/candidate.md5
$BB rm -f $NH/switch.done
$PX $D/detach.js /bin/sh $NH/switch-home.sh install      # supervised: SIGTERM SystemUI, swap, cache reset, secure_exec relaunch
i=0; while [ $i -lt 110 ]; do [ -s $NH/switch.done ] && break; $BB sleep 1; i=$((i+1)); done
$BB cat $NH/switch.done; $BB md5sum "$A"                 # -> "OK mode=install new=<pid>" ; app.js md5 == WANT
```
Confirm render with a screenshot before stripping:
```sh
ssh -i $KEY $BOX "python3 /tmp/rsh.py $TV '$BB rm -f /tmp/ch.jpg; /usr/local/bin/screenshot /tmp ch.jpg >/dev/null 2>&1; \
  n=0; while [ \$n -lt 60 ] && [ ! -s /tmp/ch.jpg ]; do $BB sleep 0.2; n=\$((n+1)); done; $BB base64 /tmp/ch.jpg'" \
  | grep -E '^[A-Za-z0-9+/]+={0,2}$' | tr -d '\n' | base64 -d > $SC/cleanhome.jpg   # look at it
```

### 5. Strip the gate (keep `app.js`)
```sh
# through rsh.py $TV:
/usr/local/bin/busybox rm -rf /var/local/alvidaa          # remove re-plant source FIRST
/usr/local/bin/busybox rm -rf /var/local/pfmParse         # the gate trigger
/usr/local/bin/busybox rm -f  /var/local/DebugPowerup
/usr/local/bin/busybox rm -rf /APPS/.alvidaa_ssh
iptables -D OUTPUT -d 127.0.0.253 -j REJECT 2>/dev/null
/usr/local/bin/busybox sync
#   verify: pfmParse gone, alvidaa gone, app.js md5 still == WANT
```
**→ Power‑cycle the TV.** Clean‑Home boots, App Store + Disney+ **recover**. Done.

---

## Route B — push an updated UI (Clean‑Home already installed)

The live `app.js` is the Clean‑Home (not stock), so `install`/`switch` won't apply. Use the
**`reswap`** mode of `switch-home-58a5le-cha.sh`: it swaps `app.js` to a new candidate and resets
the JS cache (no stock backup / cache backup needed), with the same supervised SystemUI restart
as `install` (SIGTERM, env capture, `secure_exec` relaunch — never a hand‑rolled kill).

1. **Build** the new candidate on the current channel stock (Route A step 0); stage it + the
   switch script on the box (Route A step 2).
2. **Re‑root** (Route A step 3) → power‑cycle → `:8008` up.
3. **Reswap** via `:8008`: recreate `/var/local/alvidaa/native-home`, download `switch-home.sh`
   + the candidate, write `candidate.md5`, then run `/bin/sh native-home/switch-home.sh reswap`
   (via `detach.js`, or backgrounded — the script `trap`s HUP). Poll `native-home/switch.done`
   for `OK mode=reswap new=<pid>` and confirm `app.js` md5 == the new candidate.
4. **Screenshot** to confirm, then **strip the gate** (Route A step 5) → power‑cycle.

> Same‑boot shortcut: a `:8008` shell started this boot keeps running after you strip the gate
> (the supervisor dies only at the next reboot), so you can `reswap` again before the final
> power‑cycle **without re‑rooting** — just recreate the tiny kit (`dl.js`, `native-home/`) first.
> This is how v2→v3 was pushed in one session.

---

## Recovery / rollback

- **Clean‑Home broken after a boot** → re‑root → write the channel **stock** `app.js`
  (`firmware/58a5le/…`, CHA md5 `69213fad…`) over `$A`, `chown 305:909`, `chmod 0640`, reset the
  JS cache, restart SystemUI (or run `switch-home…sh rollback` if the install backup still exists),
  → strip the gate → reboot.
- **Nuclear** → factory reset. Wipes the Clean‑Home *and* any root; the apps work immediately,
  and the channel returns to **CHA**. Then re‑run Route A.

---

## Known issues / follow‑ups

- **Time‑of‑day scenes** (resolved): the four `launcher/bg/scene-{morning,day,evening,night}.jpg`
  are 1:1 with the `mountain-{sunrise,midday,sunset,night}` keys. `timeOfDayWall` thresholds:
  sunrise 06–11h, midday 11–17h, sunset 17–21h, night 21–06h. **Keep `scene-day.jpg` a bright
  daytime scene** — a dark/moonlit image there renders a "moon at 2 pm" (the original bug was a
  wrong `scene-day.jpg`, not the logic). The screensaver cross‑fades all four every 60 s while idle.
- The **CHA switch script** (`switch-home-58a5le-cha.sh`) is the factory‑channel port of
  `switch-home-58a5le.sh` (CHB): only the `APP` path and `STOCK_MD5` differ.

---

## Why this is safe / reversible

- Only the **writable** `/APPS` operationui module and `/var/local` are touched; `/` stays
  read‑only with dm‑verity green; factory/DRM partitions are never written.
- The gate is fully removable (Route A step 5) and the vendor clears its residue at boot.
- The swap is a single file with a kept stock base; rollback restores byte‑for‑byte.
