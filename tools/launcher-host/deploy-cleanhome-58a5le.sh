#!/bin/bash
# Container-free deploy of the native clean-home to the 58A5LE.
#
# Builds the candidate locally, streams it straight to the TV over dropbear
# SSH (no Proxmox container / HTTP staging), then runs the supervised
# operationui app.js swap through the on-TV :8008 node shell (which inherits
# phoenix's vendor environment — a plain dropbear session does not, so phoenix
# fails to resolve its libs there). Both channels are direct to the TV; the
# container is not involved.
#
# Requires the persistent root channels from the kit (dropbear :2222 and the
# :8008 node rshell) and the on-TV native-home kit already installed
# (/var/local/alvidaa/native-home/switch-home.sh, /var/local/alvidaa/detach.js).
#
# Usage:  tools/launcher-host/deploy-cleanhome-58a5le.sh [--shot out.png]
# Env:    TV_SSH  ssh target (default vidaa-tv, a ~/.ssh/config alias → root@TV:2222)
#         TV_IP   TV address for the :8008 rshell (default 192.168.0.183)
set -euo pipefail
cd "$(dirname "$0")/../.."

TV_SSH="${TV_SSH:-vidaa-tv}"
TV_IP="${TV_IP:-192.168.0.183}"
RSHELL_PORT="${RSHELL_PORT:-8008}"
STOCK="firmware/58a5le/operationui/apps/launcher/js/app.js"
OUT="firmware/58a5le/candidate-cleanhome.js"
SHA="5c9e0aeaa2eb5653cc8fda0fab7690ed0bacefd2f3801c8f61be9e99c41720d3"
D="/var/local/alvidaa/native-home"
BB="/usr/local/bin/busybox"
PX="/APPS/pkgs/tv.vidaa.app.phoenix/CHA/bin/phoenix"
APP="/APPS/pkgs/tv.vidaa.app.operationui/CHB/apps/launcher/js/app.js"
SHOT=""
[ "${1:-}" = "--shot" ] && SHOT="${2:-cleanhome.png}"
sshtv() { ssh -o BatchMode=yes -o ConnectTimeout=8 "$TV_SSH" "$@"; }

echo "=== build ==="
node --check tools/launcher-host/native-cleanhome.js
node tools/launcher-host/build-native-cleanhome.cjs "$STOCK" "$OUT" "$SHA"
LMD5=$(md5 -q "$OUT" 2>/dev/null || md5sum "$OUT" | awk '{print $1}')
echo "built md5=$LMD5 size=$(wc -c < "$OUT")"

echo "=== push to TV (dropbear SSH, no container) ==="
sshtv "$BB cat > $D/candidate-native-home.js" < "$OUT"
RMD5=$(sshtv "$BB md5sum $D/candidate-native-home.js" | awk '{print $1}')
[ "$LMD5" = "$RMD5" ] || { echo "ABORT: md5 mismatch (local=$LMD5 tv=$RMD5)"; exit 1; }
echo "transfer verified (md5 match)"

echo "=== switch via :8008 node shell (phoenix env; no container) ==="
SWITCH="$(cat <<SW
$BB chmod 600 $D/candidate-native-home.js
printf '%s\n' "$RMD5" > $D/candidate.md5
rm -f $D/switch.done
$PX /var/local/alvidaa/detach.js /bin/sh $D/switch-home.sh switch
i=0
while [ \$i -lt 90 ]; do
  [ -s $D/switch.done ] && { echo "switch.done after \${i}s"; break; }
  sleep 1; i=\$((\$i + 1))
done
echo "switch.done: \$($BB cat $D/switch.done 2>&1)"
echo "app.js md5 now: \$($BB md5sum $APP | $BB awk '{print \$1}')"
SW
)"
python3 - "$TV_IP" "$RSHELL_PORT" "$SWITCH" <<'PY'
import socket, sys
ip, port, cmd = sys.argv[1], int(sys.argv[2]), sys.argv[3]
s = socket.create_connection((ip, port), timeout=10)
s.sendall((cmd + "\nexit\n").encode())
s.settimeout(120)
buf = b""
try:
    while True:
        d = s.recv(65536)
        if not d: break
        buf += d
except Exception:
    pass
s.close()
sys.stdout.write(buf.decode("utf-8", "replace"))
PY

if [ -n "$SHOT" ]; then
  echo "=== screenshot -> $SHOT ==="
  sleep 5   # let SystemUI finish restarting before the HAL capture
  sshtv 'rm -f /tmp/ch.jpg; /usr/local/bin/screenshot /tmp ch.jpg >/dev/null 2>&1; n=0; while [ $n -lt 120 ] && [ ! -s /tmp/ch.jpg ]; do sleep 0.2; n=$((n+1)); done'
  sshtv "$BB cat /tmp/ch.jpg" > "$SHOT"
  echo "wrote $SHOT ($(wc -c < "$SHOT") bytes)"
fi
echo "=== done (container not involved) ==="
