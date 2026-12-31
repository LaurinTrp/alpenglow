#!/usr/bin/env python3
"""VIDAA update-popup DNS sinkhole.

A transparent UDP+TCP DNS forwarder: it relays every query to UPSTREAM unchanged,
except the hostnames in BLOCK, which it answers with NXDOMAIN. This kills the
VIDAA "Ein neues Software-Update ist verfuegbar" popup without touching the app
platform (App Store / Disney+), because DNS filters by *hostname*, not by IP --
the update servers and the app servers share a CDN IP (131.189.69.51), so an IP
block is blunt (breaks the apps) while a DNS block is precise.

Run as a systemd service on the companion box and point the TV's DNS at the box
(primary) plus the router (secondary fallback). See README.md.
"""
import socket
import threading
import time

UPSTREAM = ("192.168.0.1", 53)           # the router (or any real resolver)
BLOCK = {                                 # update-check hostnames -> NXDOMAIN
    "ota-tv.vidaahub.com",                #   the update check (queried at check time)
    "upgrade-plc-tv.vidaahub.com",        #   the update payload server
}
LOGPATH = "/var/log/dns-sinkhole.log"     # logs blocked + any *.vidaahub.com query

LOG = open(LOGPATH, "a", buffering=1)


def log(client, name, tag=""):
    # keep the log small + relevant: only blocked and VIDAA domains
    if tag or "vidaahub" in name.lower():
        LOG.write("%s  %-15s %s%s\n" % (time.strftime("%Y-%m-%d %H:%M:%S"), client, name, tag))


def qname(data):
    """Parse the queried hostname out of a DNS message."""
    try:
        i, parts = 12, []
        while i < len(data) and data[i] != 0:
            n = data[i]
            if n > 63:
                break
            parts.append(data[i + 1:i + 1 + n].decode("latin1", "replace"))
            i += 1 + n
        return ".".join(parts) or "."
    except Exception:
        return "?"


def nxdomain(query):
    """Turn a query into an NXDOMAIN response (QR=1, RA=1, RCODE=3, no answers)."""
    r = bytearray(query)
    r[2] = 0x81
    r[3] = 0x83
    r[6] = r[7] = r[8] = r[9] = 0
    return bytes(r)


def blocked(name):
    return name.lower().rstrip(".") in BLOCK


def serve_udp():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    s.bind(("0.0.0.0", 53))
    while True:
        try:
            data, addr = s.recvfrom(4096)
            name = qname(data)
            if blocked(name):
                log(addr[0], name, " [BLOCKED]")
                s.sendto(nxdomain(data), addr)
                continue
            log(addr[0], name)
            u = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
            u.settimeout(5)
            u.sendto(data, UPSTREAM)
            resp, _ = u.recvfrom(4096)
            s.sendto(resp, addr)
            u.close()
        except Exception:
            pass


def handle_tcp(conn, addr):
    try:
        conn.settimeout(6)
        hdr = conn.recv(2)
        ln = int.from_bytes(hdr, "big")
        data = b""
        while len(data) < ln:
            data += conn.recv(ln - len(data))
        name = qname(data)
        if blocked(name):
            log(addr[0], name, " [BLOCKED]")
            r = nxdomain(data)
            conn.sendall(len(r).to_bytes(2, "big") + r)
            return
        log(addr[0], name)
        u = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        u.settimeout(6)
        u.connect(UPSTREAM)
        u.sendall(hdr + data)
        rh = u.recv(2)
        rl = int.from_bytes(rh, "big")
        rd = b""
        while len(rd) < rl:
            rd += u.recv(rl - len(rd))
        conn.sendall(rh + rd)
        u.close()
    except Exception:
        pass
    finally:
        try:
            conn.close()
        except Exception:
            pass


def serve_tcp():
    s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    s.bind(("0.0.0.0", 53))
    s.listen(32)
    while True:
        try:
            conn, addr = s.accept()
            threading.Thread(target=handle_tcp, args=(conn, addr), daemon=True).start()
        except Exception:
            pass


if __name__ == "__main__":
    threading.Thread(target=serve_udp, daemon=True).start()
    serve_tcp()
