# Set up the External Launcher

**Status** · Maintained<br>
**Applies to** · Stock VIDAA TVs with compatible pairing and browser support<br>
**Recovery** · [Return to stock Home](#return-to-stock-home)

The TV loads a web page from a Pi, NAS or PC on your network. The host must
stay awake. Start with the [compatibility table](../research/TESTED-MODELS.md)
and [security notes](../../SECURITY.md). You need Python 3 with venv, OpenSSL,
the TV's LAN address and its Wi-Fi MAC address.

## Prepare the host

Clone the repository and keep the certificate and key private.

```sh
git clone https://github.com/carteakey/alvidaa
cd alvidaa
mkdir -p server/keys
```

For modern TVs, place the official VIDAA Smart TV Android app's
`client_mobile_android.p12` in `server/keys/`. See the
[certificate notes](../models/50A51HUV/09.01O.P0813/findings/01-mqtt-bridge.md)
for the file location and import password. Run both commands from the
repository root with OpenSSL 3. Enter the import password at each prompt.

```sh
umask 077
openssl pkcs12 -legacy -in server/keys/client_mobile_android.p12 \
  -clcerts -nokeys -out server/keys/vidaa_cert.pem
openssl pkcs12 -legacy -in server/keys/client_mobile_android.p12 \
  -nocerts -nodes -out server/keys/vidaa_key.pem
```

Keep the keystore, certificate and unencrypted private key in `server/keys/`.
The repository does not include them.

## Pair and start the server

Stop any existing server for this TV first. Two connections using the same
identity will disconnect each other. Replace the quoted placeholders below
with your own values. Enter the PIN displayed on the TV when prompted.

```sh
cd server
python3 -m venv venv
./venv/bin/python -m pip install paho-mqtt
TV_IP='<tv-ip>'
TV_MAC='<tv-wifi-mac>' ./venv/bin/python pair.py "$TV_IP"
./venv/bin/python vidaa_server.py "$TV_IP" 8765
```

## Check the page before installing

1. Open `http://<host-ip>:8765/` in the TV browser. Use the computer's LAN
   address. Confirm that apps and inputs appear and the remote works.
2. On a build with verified browser installation, choose **Install as app**,
   confirm, restart the TV and open **Home**. Keep the same host address and
   port thereafter.
3. If you see `503 appconfig`, stop and check your [model guide](../models/README.md).
   The [55A6NV installation](ALVIDAA-HOME-INSTALL.md) was verified only on
   `55A6NV` with `V0000.09.60L.Q0623`. A matching firmware prefix is insufficient.

## Make the Home button return to alvidaa

The watcher is disabled in the shipped configuration. After testing the tile,
set `watcher.enabled` to `true` in `server/config.json` and restart the server.
Press Home from an app. Stock Home may appear briefly before alvidaa opens.
For automatic server startup see the [Pi service guide](DEPLOY.md). Keep
your installed port when adapting its example.

## Return to stock Home

Set `watcher.enabled` to `false` and restart the server, or stop the server.
Press Home to verify stock Home stays visible. This leaves the tile installed.
For removal follow the procedure for your installation method, including
[55A6NV uninstallation](ALVIDAA-HOME-INSTALL.md#uninstallation) if applicable.
