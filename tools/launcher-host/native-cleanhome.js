/* alvidaa Clean Home (DE) — native lane-3 port.
 *
 * Reuses the external clean-home design + logic, but offline: data comes from
 * native-platform.js (the vendor SDK), prefs from sdk.storage, wallpapers are
 * inlined by the builder (self.AlvidaaCleanWalls / self.AlvidaaCleanWallDefault),
 * icons paint via background-image, and navigation uses the vendor key-down
 * event. Cobalt-safe: no fetch, no SVG rendering, no network.
 *
 * Exposes self.AlvidaaNativeComponent, consumed by native-entry.js.
 */
(function (root) {
  "use strict";
  var doc = root.document;

  /* ---- vendor icon resolution (mirrors native-alvidaa.js) ---- */
  function unwrap(v) {
    if (typeof v !== "string") return "";
    var m = "iconDownload";
    if (v.indexOf("data:image") === 0 && v.indexOf(m) >= 0) return v.slice(v.indexOf(m) + m.length);
    return v;
  }
  function allowedIcon(v) {
    if (!v) return "";
    if (/^(var\/local\/storeAppIcon\/|file:\/\/\/|\/(?!\/)|data:image\/(png|jpeg|webp);base64,)/i.test(v)) return v;
    if (/^https:\/\/([a-z0-9-]+\.)*vidaahub\.com\//i.test(v)) return v;
    return "";
  }
  function appIconUrl(app) {
    var c = [app.img, app.presetImg, app.icon, app.appIcon, app.icon_local_url,
      app.iconLocalUrl, app.localIcon, app.httpIcon, app.icon_web_url], i, ic = "";
    for (i = 0; i < c.length && !ic; i++) ic = allowedIcon(unwrap(typeof c[i] === "string" ? c[i] : ""));
    return ic.indexOf("var/local/storeAppIcon/") === 0 ? "file:///hisenseUI/" + ic : ic;
  }
  function cleanName(raw) { return String(raw || "").replace(/\s*[\u25b6\u25ba\u25b8]+\s*$/, "").trim(); }
  function signalFlag(v) { return v === 1 || v === "1" || v === true || v === "true"; }
  function signalOf(s) { return !!s && typeof s === "object" && (signalFlag(s.hasSignal) || signalFlag(s.isSignal) || signalFlag(s.has_signal) || signalFlag(s.is_signal) || signalFlag(s.signal)); }

  var CSS = [
    "#alvch{position:fixed;left:0;top:0;width:100%;height:100%;overflow:hidden;background:#090e19;",
    "font-family:Arial,'Helvetica Neue',sans-serif;color:#f7f8fa;}",
    "#alvch *{margin:0;padding:0;box-sizing:border-box;}",
    "#alvch #root{position:absolute;width:1920px;height:1080px;transform-origin:0 0;overflow:hidden;}",
    "#alvch #wall{position:absolute;left:0;top:0;width:100%;height:100%;background-position:center;background-size:cover;background-repeat:no-repeat;}",
    "#alvch #wall2{position:absolute;left:0;top:0;width:100%;height:100%;background-position:center;background-size:cover;background-repeat:no-repeat;opacity:0;transition:opacity 1.3s ease;}",
    "#alvch #shade{position:absolute;left:0;top:0;width:100%;height:100%;background:linear-gradient(180deg,rgba(0,0,0,.55) 0%,rgba(0,0,0,.05) 32%,rgba(0,0,0,.10) 55%,rgba(0,0,0,.78) 100%);}",
    "#alvch #tabs{position:absolute;left:96px;top:64px;display:flex;gap:12px;z-index:6;}",
    "#alvch .tab{font-size:30px;font-weight:700;color:#ced1d8;padding:12px 30px;border-radius:32px;border:2px solid transparent;}",
    "#alvch .tab.current{color:#f7f8fa;background:rgba(255,255,255,.12);}",
    "#alvch .tab.focus{color:#0b0e14;background:#f7f8fa;}",
    "#alvch #clock{position:absolute;right:96px;top:52px;text-align:right;text-shadow:0 2px 10px rgba(0,0,0,.6);z-index:6;}",
    "#alvch #time{font-size:46px;font-weight:700;letter-spacing:1px;}",
    "#alvch #date{font-size:24px;color:#ced1d8;margin-top:4px;}",
    "#alvch .page{position:absolute;left:0;right:0;top:0;bottom:0;display:none;}",
    "#alvch .page.on{display:block;}",
    "#alvch #dockwrap{position:absolute;left:0;right:0;top:690px;height:300px;overflow:visible;}",
    "#alvch #dock{position:absolute;left:96px;top:24px;transition:transform .14s cubic-bezier(.2,.8,.2,1);}",
    "#alvch .fade{position:absolute;top:0;bottom:0;width:96px;pointer-events:none;z-index:2;}",
    "#alvch #fadeL{left:0;background:linear-gradient(90deg,rgba(0,0,0,.85),rgba(0,0,0,0));}",
    "#alvch #fadeR{right:0;background:linear-gradient(270deg,rgba(0,0,0,.85),rgba(0,0,0,0));}",
    "#alvch .fade.off{display:none;}",
    "#alvch .tile{width:180px;flex:none;text-align:center;transition:left .16s cubic-bezier(.2,.8,.2,1);}",
    "#alvch .tile .ico{position:relative;width:180px;height:180px;border-radius:38px;overflow:hidden;background:#191c22;display:flex;align-items:center;justify-content:center;background-size:cover;background-position:center;box-shadow:0 10px 28px rgba(0,0,0,.45);transition:transform .12s ease-out,box-shadow .12s;}",
    "#alvch .tile .ico .txt{padding:0 14px;font-size:28px;font-weight:700;line-height:1.15;overflow-wrap:break-word;color:#fff;}",
    "#alvch .tile .lbl{margin-top:18px;font-size:24px;color:#ced1d8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;opacity:0;transition:opacity .12s;}",
    "#alvch .tile.focus .ico{transform:scale(1.09);box-shadow:0 0 0 5px #f7f8fa,0 18px 40px rgba(0,0,0,.6);}",
    "#alvch .tile.focus .lbl{opacity:1;color:#f7f8fa;}",
    "#alvch .tile.moving .ico{transform:scale(1.09);box-shadow:0 0 0 5px #f7f8fa,0 0 0 11px rgba(120,170,255,.65);}",
    "#alvch .tile.moving .lbl{opacity:0;}",
    "#alvch .mv-move{position:absolute;left:0;top:-48px;width:180px;text-align:center;color:#f2f5ff;font-size:26px;line-height:1;text-shadow:0 2px 10px rgba(0,0,0,.75);pointer-events:none;}",
    "#alvch #dockhint{position:absolute;left:0;right:0;text-align:center;top:1036px;font-size:20px;color:rgba(206,209,216,.72);}",
    "#alvch #allbtn{position:absolute;left:834px;top:956px;width:244px;display:flex;flex-direction:column;align-items:center;gap:4px;padding:12px 0 14px;border-radius:26px;color:#ced1d8;background:rgba(25,28,34,.72);border:2px solid rgba(255,255,255,.14);}",
    "#alvch #allbtn .chev{width:0;height:0;border-left:11px solid transparent;border-right:11px solid transparent;border-top:13px solid currentColor;margin-bottom:4px;}",
    "#alvch #allbtn span{font-size:20px;font-weight:700;letter-spacing:.5px;}",
    "#alvch #allbtn.focus{background:#f7f8fa;color:#0b0e14;}",
    "#alvch .grid{position:absolute;left:96px;top:360px;width:1728px;height:560px;}",
    "#alvch .card{position:absolute;width:336px;height:146px;border-radius:30px;padding:0 34px;display:flex;flex-direction:column;justify-content:center;background:rgba(25,28,34,.72);border:2px solid rgba(255,255,255,.10);transition:transform .12s,background .12s;}",
    "#alvch .card .t{font-size:30px;font-weight:700;}",
    "#alvch .card .s{font-size:20px;color:#ced1d8;margin-top:8px;}",
    "#alvch .card .conn{font-size:21px;color:#4ade80;margin-top:8px;}",
    "#alvch .card.focus .conn{color:#15803d;}",
    "#alvch .card.focus{background:#f7f8fa;color:#0b0e14;transform:scale(1.02);border-color:#f7f8fa;}",
    "#alvch .card.focus .s{color:#3a3f48;}",
    "#alvch .gridtitle{position:absolute;left:96px;top:340px;font-size:30px;font-weight:700;color:#ced1d8;}",
    "#alvch #all{position:absolute;left:0;top:0;width:100%;height:100%;background:#060911;display:none;z-index:8;}",
    "#alvch #all.on{display:block;}",
    "#alvch #all h1{position:absolute;left:96px;top:64px;font-size:40px;}",
    "#alvch #allhint{position:absolute;right:96px;top:78px;font-size:22px;color:#ced1d8;}",
    "#alvch #allscroll{position:absolute;left:0;right:0;top:170px;bottom:0;overflow:hidden;}",
    "#alvch #allgrid{position:absolute;left:96px;top:20px;width:1728px;height:900px;transition:transform .14s cubic-bezier(.2,.8,.2,1);}",
    "#alvch #allgrid .tile .lbl{opacity:1;}",
    "#alvch .tile .star{display:none;position:absolute;right:12px;top:8px;font-size:26px;color:#ffd34d;text-shadow:0 1px 4px rgba(0,0,0,.7);pointer-events:none;}",
    "#alvch #allgrid .tile.fav .star{display:block;}",
    "#alvch .hidetile .ico{background:#10141d;border:3px dashed rgba(255,255,255,.26);}",
    "#alvch .hidetile .ico .txt{font-size:60px;font-weight:300;color:#aeb6c4;}",
    "#alvch .hidetile.focus .ico{border-color:#0b0e14;}",
    "#alvch #toast{position:absolute;left:50%;top:180px;transform:translateX(-50%);background:rgba(10,12,16,.9);border:1px solid rgba(255,255,255,.2);border-radius:18px;padding:16px 34px;font-size:24px;opacity:0;transition:opacity .2s;pointer-events:none;z-index:9;}",
    "#alvch #toast.on{opacity:1;}",
    "#alvch #status{position:absolute;left:96px;top:760px;font-size:28px;color:#ced1d8;}",
    "#alvch #prefs{position:absolute;left:0;top:0;width:100%;height:100%;background:#060911;display:none;z-index:8;}",
    "#alvch #prefs.on{display:block;}",
    "#alvch #prefs h1{position:absolute;left:96px;top:64px;font-size:40px;}",
    "#alvch #prefhint{position:absolute;right:96px;top:78px;font-size:22px;color:#ced1d8;}",
    "#alvch #preflist{position:absolute;left:130px;right:130px;top:210px;}",
    "#alvch .prefrow{display:flex;align-items:center;justify-content:space-between;height:94px;margin-bottom:14px;border-radius:22px;border:2px solid rgba(255,255,255,.08);background:rgba(25,28,34,.55);}",
    "#alvch .prefrow.focus{background:#f7f8fa;color:#0b0e14;border-color:#f7f8fa;}",
    "#alvch .preflabel{font-size:32px;font-weight:700;margin-left:38px;}",
    "#alvch .prefval{font-size:30px;color:#ced1d8;display:flex;align-items:center;margin-right:38px;}",
    "#alvch .prefrow.focus .prefval{color:#2a2f38;}",
    "#alvch .prefval .chv{font-size:22px;opacity:.55;margin:0 14px;}",
    "#alvch #saver{position:absolute;left:0;top:0;width:100%;height:100%;background:rgba(6,9,17,.3);opacity:0;visibility:hidden;transition:opacity 1.1s ease;z-index:20;pointer-events:none;}",
    "#alvch #root.saver-on #saver{opacity:1;visibility:visible;}",
    "#alvch #svclock{position:absolute;left:0;top:430px;width:100%;text-align:center;transition:transform 6s ease-in-out;text-shadow:0 4px 30px rgba(0,0,0,.85);}",
    "#alvch #svtime{font-size:150px;font-weight:300;letter-spacing:3px;line-height:1;}",
    "#alvch #svdate{font-size:44px;font-weight:400;color:#e8eaf0;margin-top:16px;}",
    "#alvch #root.saver-on #tabs,#alvch #root.saver-on #clock,#alvch #root.saver-on .page,#alvch #root.saver-on #all,#alvch #root.saver-on #prefs{opacity:0;transition:opacity .9s ease;pointer-events:none;}"
  ].join("");

  var HTML = [
    '<div id="root">',
    '<div id="wall"></div><div id="wall2"></div><div id="shade"></div>',
    '<div id="tabs"><div class="tab" data-tab="0">Apps</div><div class="tab" data-tab="1">Eing\u00e4nge</div><div class="tab" data-tab="2">Fernseher</div></div>',
    '<div id="clock"><div id="time">--:--</div><div id="date"></div></div>',
    '<section class="page" id="p-apps"><div id="status"></div><div id="dockwrap"><div id="dock"></div><div class="fade off" id="fadeL"></div><div class="fade off" id="fadeR"></div></div><div id="dockhint"></div><div id="allbtn"><div class="chev"></div><span>Alle Apps</span></div></section>',
    '<section class="page" id="p-inputs"><div class="grid" id="inputs"></div></section>',
    '<section class="page" id="p-tv"><div class="grid" id="tvmenu"></div></section>',
    '<section id="all"><h1>Alle Apps</h1><div id="allhint">OK \u00f6ffnen \u00b7 gedr\u00fcckt halten: Favorit \u00b7 Zur\u00fcck schlie\u00dfen</div><div id="allscroll"><div id="allgrid"></div></div></section>',
    '<section id="prefs"><h1>Einstellungen</h1><div id="prefhint">\u25C0 \u25B6 \u00e4ndern \u00b7 Zur\u00fcck schlie\u00dfen</div><div id="preflist"></div></section>',
    '<div id="toast"></div>',
    '<div id="saver"><div id="svclock"><div id="svtime">--:--</div><div id="svdate"></div></div></div>',
    '</div>'
  ].join("");

  function create(sdk) {
    return {
      name: "Launcher",
      render: function (h) { return h("div", { attrs: { id: "alvch" } }); },
      mounted: function () {
        var host = this.$el;
        try { this._boot(); }
        catch (e) {
          try {
            host.innerHTML = '<div style="position:fixed;left:0;top:0;width:100%;height:100%;' +
              'background:#200;color:#fff;font:24px monospace;padding:40px;white-space:pre-wrap;z-index:99999">' +
              'ALVCH ERROR\n' + String((e && (e.stack || e.message)) || e) + '</div>';
          } catch (e2) {}
        }
      },
      activated: function () { if (this._resume) this._resume(); },
      deactivated: function () { if (this._pause) this._pause(); },
      beforeDestroy: function () { if (this._teardown) this._teardown(); },
      methods: {
        _boot: function () {
          var vm = this, host = this.$el;
          if (!doc.getElementById("alvch-css")) {
            var st = doc.createElement("style"); st.id = "alvch-css"; st.textContent = CSS; doc.head.appendChild(st);
          }
          host.innerHTML = HTML;
          function gid(id) { return host.querySelector("#" + id); }
          function qa(sel) { return Array.prototype.slice.call(host.querySelectorAll(sel)); }

          var keys = (sdk && sdk.key && sdk.key.KEYMAP) || {};
          var K_LEFT = keys.LEFT, K_RIGHT = keys.RIGHT, K_UP = keys.UP, K_DOWN = keys.DOWN,
            K_OK = keys.ENTER, K_BACK = keys.BACK, K_RETURN = keys.RETURN;
          var K_FAV = 659;   // the remote's custom (heart+) button
          var K_SOURCE = 505;   // the remote's Source/input button
          var K_APPS = 615;   // the remote's Apps button

          /* ---- storage via the vendor SDK ---- */
          function load(k, d) { try { var v = sdk.storage.get(k); v = v == null ? null : JSON.parse(v); return v == null ? d : v; } catch (e) { return d; } }
          function save(k, v) { try { sdk.storage.set(k, JSON.stringify(v)); } catch (e) {} }
          var SK = { favs: "cleanhome.favs.v1", wall: "cleanhome.wall.v2", saverDelay: "cleanhome.saver.v1", saverVariety: "cleanhome.variety.v1", hidden: "cleanhome.hidden.v1" };
          var hidden = load(SK.hidden, null), showHidden = false;   // hidden app ids (null until seeded with the App Store)

          /* ---- wallpaper (inlined data URIs baked by the builder) ---- */
          var WALLDATA = root.AlvidaaCleanWalls || {};
          var WALLS = ["auto", "mountain-sunrise", "mountain-midday", "mountain-sunset", "mountain-night", ""]; // stored as an index
          var WALL_LABELS = { "auto": "Tageszeit", "": "schlicht",
            "mountain-sunrise":"Berg am Morgen", "mountain-midday":"Berg am Tag", "mountain-sunset":"Berg am Abend", "mountain-night":"Berg bei Nacht" };
          var SCENE_KEYS = ["mountain-sunrise", "mountain-midday", "mountain-sunset", "mountain-night"];
          var wallIdx = load(SK.wall, 0) % WALLS.length, curWallKey = null, wallFadeT = null;
          function timeOfDayWall() { var h = new Date().getHours();
            if (h >= 6 && h < 11) return "mountain-sunrise"; if (h >= 11 && h < 17) return "mountain-midday";
            if (h >= 17 && h < 21) return "mountain-sunset"; return "mountain-night"; }
          function currentWall() { var w = WALLS[wallIdx % WALLS.length]; return w === "auto" ? timeOfDayWall() : w; }
          function wallBg(key) { var uri = key && WALLDATA[key];
            return uri ? 'url("' + uri + '"),linear-gradient(160deg,#090e19,#14233b)' : "linear-gradient(160deg,#090e19,#14233b)"; }
          function setWall(key) { if (key === curWallKey) return; var bg = wallBg(key);
            if (curWallKey === null) { gid("wall").style.backgroundImage = bg; }
            else { var w2 = gid("wall2"); w2.style.backgroundImage = bg; w2.style.opacity = "1";
              clearTimeout(wallFadeT); wallFadeT = setTimeout(function () { gid("wall").style.backgroundImage = bg; w2.style.opacity = "0"; }, 1400); }
            curWallKey = key; }
          function applyWall() { setWall(currentWall()); }

          /* ---- clock ---- */
          var DAYS = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];
          var MONTHS = ["Januar", "Februar", "M\u00e4rz", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
          function pad(n) { return (n < 10 ? "0" : "") + n; }
          function tick() { var d = new Date();
            var tt = pad(d.getHours()) + ":" + pad(d.getMinutes()),
                dd = DAYS[d.getDay()] + ", " + d.getDate() + ". " + MONTHS[d.getMonth()];
            gid("time").textContent = tt; gid("date").textContent = dd;
            gid("svtime").textContent = tt; gid("svdate").textContent = dd; }

          /* ---- toast ---- */
          var toastT = null;
          function toast(msg) { var t = gid("toast"); t.textContent = msg; t.classList.add("on");
            clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove("on"); }, 2400); }

          /* ---- idle screensaver ---- */
          var DRIFT_MS = 60000;                                 // clock drifts + scene cross-fades every 60s
          var IDLE_MS = load(SK.saverDelay, 300000);            // screensaver idle delay (0 = off)
          var saverVariety = load(SK.saverVariety, 1);          // cycle scenes while idle
          function driftSaver(center) {
            var dx = center ? 0 : Math.round((Math.random() * 2 - 1) * 520);
            var dy = center ? 0 : Math.round((Math.random() * 2 - 1) * 330);
            gid("svclock").style.transform = "translate(" + dx + "px," + dy + "px)";
          }
          function enterSaver() { if (vm._saver) return; vm._saver = true; driftSaver(true);
            var ci = SCENE_KEYS.indexOf(curWallKey); vm._svWallI = ci < 0 ? 0 : ci;
            vm._nextDrift = Date.now() + DRIFT_MS; gid("root").classList.add("saver-on"); }
          function cycleSaverWall() { vm._svWallI = (vm._svWallI + 1) % SCENE_KEYS.length; setWall(SCENE_KEYS[vm._svWallI]); }
          function exitSaver() { if (!vm._saver) return; vm._saver = false; gid("root").classList.remove("saver-on"); applyWall(); }

          /* ---- apps ---- */
          var PREFER = [/netflix/i, /magenta/i, /prime|amazon/i, /disney/i, /youtube/i, /rtl|tvnow/i, /ard|das erste/i, /zdf/i];
          var COLORS = [[/magenta|telekom/i, "#dd007f"], [/zdf/i, "#f16b00"], [/ard|das erste/i, "#0646bf"],
            [/netflix/i, "#141414"], [/youtube/i, "#e62117"], [/prime|amazon/i, "#00a8e1"], [/disney/i, "#0b1f5c"]];
          var MAX_DOCK = 8;
          var APPS = [], FAVS = load(SK.favs, null);

          function normalize(rows) { var seen = {}, out = [];
            (rows || []).forEach(function (r) {
              if (!r || r.appId == null) return; var id = String(r.appId), name = cleanName(r.appName || r.name);
              if (!id || !name || seen[id]) return; seen[id] = 1;
              out.push({ id: id, name: name, icon: appIconUrl(r) }); });
            return out; }
          function rank(a) { for (var i = 0; i < PREFER.length; i++) if (PREFER[i].test(a.name)) return i; return 99; }
          function defaultFavs() { var av = APPS.filter(function (a) { return !isHidden(a.id); });
            return av.slice().sort(function (a, b) { return rank(a) - rank(b); })
            .filter(function (a) { return rank(a) < 99; }).concat(av.filter(function (a) { return rank(a) === 99; }))
            .slice(0, MAX_DOCK).map(function (a) { return a.id; }); }
          function byId(id) { for (var i = 0; i < APPS.length; i++) if (APPS[i].id === id) return APPS[i]; return null; }
          function isHidden(id) { return !!hidden && hidden.indexOf(id) >= 0; }
          function dockApps() { var ids = (FAVS || defaultFavs()).filter(function (id) { return byId(id) && !isHidden(id); }); return ids.map(byId); }
          function colorFor(name) { for (var i = 0; i < COLORS.length; i++) if (COLORS[i][0].test(name)) return COLORS[i][1]; return "#191c22"; }

          function makeTile(app) {
            var t = doc.createElement("div"); t.className = "tile"; t.dataset.id = app.id;
            var ico = doc.createElement("div"); ico.className = "ico";
            if (app.icon) { ico.style.backgroundImage = 'url("' + app.icon + '")'; }
            else { ico.style.background = colorFor(app.name);
              var s = doc.createElement("div"); s.className = "txt"; s.textContent = app.name;
              var longest = Math.max.apply(null, app.name.split(/\s+/).map(function (w) { return w.length; }));
              if (longest > 9) s.style.fontSize = Math.max(17, Math.floor(28 * 9 / longest)) + "px";
              ico.appendChild(s); }
            var l = doc.createElement("div"); l.className = "lbl"; l.textContent = app.name;
            var star = doc.createElement("div"); star.className = "star"; star.textContent = "\u2605"; ico.appendChild(star);
            t.appendChild(ico); t.appendChild(l); return t;
          }
          function setStatus(s) { gid("status").textContent = s; }

          function launch(id) {
            try { platform.launchApp(id); } catch (e) { toast("Start fehlgeschlagen"); }
          }

          /* ---- inputs ---- */
          var SOURCES = [];
          function inputRank(name) { var n = String(name).toUpperCase().replace(/\s+/g, "");
            if (n === "TV") return 0; var m = n.match(/^HDMI(\d)$/); return m ? parseInt(m[1], 10) : 100; }
          function renderInputs() {
            var g = gid("inputs"); g.textContent = "";
            var srcs = SOURCES.slice().sort(function (a, b) { return inputRank(a.name) - inputRank(b.name); });
            srcs.forEach(function (s) {
              var name = cleanName(s.name).replace(/^HDMI\s*(\d)$/i, "HDMI $1");
              var c = card(name, "", {}); c._sourceId = s.rawId;
              if (s.connected) { var cs = doc.createElement("div"); cs.className = "conn"; cs.textContent = "\u25cf Verbunden"; c.appendChild(cs); }
              g.appendChild(c); });
            if (!SOURCES.length) g.appendChild(card("Keine Eing\u00e4nge", "", {}));
            layoutGrid(g, 4, 408, 150, 32, 32);
          }
          function switchSource(rawId, name) {
            toast("Wechsle zu " + name + " \u2026");
            try { platform.changeSource(rawId); } catch (e) { toast("Eingang nicht verf\u00fcgbar"); }
          }

          /* ---- TV menu ---- */
          var TV_ITEMS = [
            ["TV-Einstellungen", "Bild, Ton, Netzwerk \u2026", "tvsettings"],
            ["Alle Apps", "Alle installierten Apps", "all"],
            ["Startseite anpassen", "Favoriten sortieren", "edit"],
            ["Einstellungen", "Schoner, Hintergrund \u2026", "prefs"]
          ];
          function card(title, sub, data) {
            var c = doc.createElement("div"); c.className = "card";
            var t = doc.createElement("div"); t.className = "t"; t.textContent = title; c.appendChild(t);
            if (sub) { var s = doc.createElement("div"); s.className = "s"; s.textContent = sub; c.appendChild(s); }
            for (var k in data) c.dataset[k] = data[k]; return c;
          }
          function layoutGrid(container, perRow, cw, ch, gx, gy) {
            var kids = container.children;
            for (var i = 0; i < kids.length; i++) {
              kids[i].style.position = "absolute";
              kids[i].style.left = (i % perRow) * (cw + gx) + "px";
              kids[i].style.top = Math.floor(i / perRow) * (ch + gy) + "px";
            }
          }
          (function () { var g = gid("tvmenu"); TV_ITEMS.forEach(function (it) { g.appendChild(card(it[0], it[1], { action: it[2] })); }); layoutGrid(g, 4, 408, 150, 32, 32); })();

          /* ---- focus model ---- */
          var tab = 0, zone = "content", idx = { 0: 0, 1: 0, 2: 0 }, allIdx = 0, moving = null;
          var dock = gid("dock");
          function items() {
            if (zone === "all") return Array.prototype.slice.call(gid("allgrid").children);
            if (tab === 0) return Array.prototype.slice.call(dock.children);
            return Array.prototype.slice.call(gid(tab === 1 ? "inputs" : "tvmenu").children);
          }
          function paint() {
            if (zone === "prefs") { paintPrefs(); return; }
            qa(".focus").forEach(function (e) { e.classList.remove("focus"); });
            qa(".tab").forEach(function (e, i) { e.classList.toggle("current", i === tab); if (zone === "tabs" && i === tab) e.classList.add("focus"); });
            ["p-apps", "p-inputs", "p-tv"].forEach(function (p, i) { gid(p).classList.toggle("on", i === tab); });
            if (zone === "tabs") return;
            if (zone === "more") { gid("allbtn").classList.add("focus"); return; }
            var list = items(); if (!list.length) return;
            var i = zone === "all" ? allIdx : idx[tab]; i = Math.max(0, Math.min(i, list.length - 1));
            if (zone === "all") allIdx = i; else idx[tab] = i;
            list[i].classList.add("focus");
            if (zone === "all") scrollAll(i); else if (tab === 0) scrollDock(i);
          }
          function scrollDock(i) { var step = 224, visible = 8, n = dock.children.length;
            if (n > visible) { var off = Math.max(0, Math.min(i - (visible - 2), n - visible)) * step;
              dock.style.transform = "translateX(" + (-off) + "px)";
              gid("fadeL").classList.toggle("off", off === 0);
              gid("fadeR").classList.toggle("off", off >= (n - visible) * step); return; }
            var cw = n > 0 ? n * step - (step - 180) : 0;   // keep the row centered (equal margins) as favorites change
            dock.style.transform = "translateX(" + ((1920 - cw) / 2 - 96) + "px)";
            gid("fadeL").classList.add("off"); gid("fadeR").classList.add("off"); }
          function scrollAll(i) { var row = Math.floor(i / 8), off = Math.max(0, row - 2) * 252;
            gid("allgrid").style.transform = "translateY(" + (-off) + "px)"; }

          function renderDock() {
            dock.textContent = ""; var list = dockApps();
            list.forEach(function (a, i) { var t = makeTile(a); t.style.position = "absolute"; t.style.left = (i * 224) + "px"; dock.appendChild(t); });
            setStatus(list.length ? "" : (APPS.length ? "Keine Favoriten \u2013 Fernseher \u203a Alle Apps" : "Lade Apps \u2026"));
            gid("dockhint").textContent = list.length ? "App gedr\u00fcckt halten zum Bearbeiten" : "";
            if (idx[0] >= list.length) idx[0] = Math.max(0, list.length - 1);
            paint();
          }
          function isStore(a) { return /app\s*store/i.test(a.name); }
          function allAppsSorted() {   // favourites (dock order) first, then the rest A-Z; hidden excluded
            var favs = FAVS || defaultFavs(), fav = [], rest = [];
            APPS.forEach(function (a) { if (isHidden(a.id)) return; if (favs.indexOf(a.id) >= 0) fav.push(a); else rest.push(a); });
            fav.sort(function (a, b) { return favs.indexOf(a.id) - favs.indexOf(b.id); });
            rest.sort(function (a, b) { var x = a.name.toLowerCase(), y = b.name.toLowerCase(); return x < y ? -1 : x > y ? 1 : 0; });
            return fav.concat(rest);
          }
          function makeHideTile(n) {
            var t = doc.createElement("div"); t.className = "tile hidetile"; t.dataset.hidetile = "1";
            var ico = doc.createElement("div"); ico.className = "ico";
            var s = doc.createElement("div"); s.className = "txt"; s.textContent = String(n); ico.appendChild(s);
            var l = doc.createElement("div"); l.className = "lbl"; l.textContent = "Ausgeblendet"; t.appendChild(ico); t.appendChild(l);
            return t;
          }
          function renderAll() { var g = gid("allgrid"), favs = FAVS || defaultFavs(); g.textContent = "";
            if (showHidden) {
              var hid = APPS.filter(function (a) { return isHidden(a.id); });
              hid.sort(function (a, b) { var x = a.name.toLowerCase(), y = b.name.toLowerCase(); return x < y ? -1 : x > y ? 1 : 0; });
              hid.forEach(function (a) { g.appendChild(makeTile(a)); });
              gid("all").querySelector("h1").textContent = "Ausgeblendete Apps";
              gid("allhint").textContent = "OK einblenden \u00b7 Zur\u00fcck schlie\u00dfen";
            } else {
              allAppsSorted().forEach(function (a) { var t = makeTile(a); if (favs.indexOf(a.id) >= 0) t.classList.add("fav"); g.appendChild(t); });
              var nh = (hidden || []).length; if (nh) g.appendChild(makeHideTile(nh));
              gid("all").querySelector("h1").textContent = "Alle Apps";
              gid("allhint").textContent = "OK \u00f6ffnen \u00b7 halten: ausblenden \u00b7 \u2665 Favorit \u00b7 Zur\u00fcck";
            }
            layoutGrid(g, 8, 180, 222, 41, 30); }
          function openAll() { showHidden = false; renderAll(); zone = "all"; allIdx = 0; gid("all").classList.add("on"); paint(); }
          function closeAll() { showHidden = false; zone = "content"; gid("all").classList.remove("on"); paint(); }
          function openHidden() { showHidden = true; renderAll(); allIdx = 0; paint(); }
          function closeHidden() { showHidden = false; renderAll(); allIdx = 0; paint(); }
          function toggleFav(id) {
            if (!byId(id)) return;
            var favs = (FAVS || defaultFavs()).slice(), at = favs.indexOf(id);
            if (at >= 0) { favs.splice(at, 1); toast("Von Startseite entfernt"); }
            else if (favs.length >= MAX_DOCK) { toast("Maximal " + MAX_DOCK + " Favoriten"); return; }
            else { favs.push(id); toast("Zur Startseite hinzugef\u00fcgt"); }
            FAVS = favs; save(SK.favs, FAVS); renderDock();
            var g = gid("allgrid"), kids = g ? g.children : [], on = FAVS.indexOf(id) >= 0;
            for (var k = 0; k < kids.length; k++) if (kids[k].dataset.id === id) {
              kids[k].classList.toggle("fav", on);
              var st = kids[k].querySelector(".star"); if (st) st.style.display = on ? "block" : "none";
            }
            paint();
          }
          function hideApp(id) {
            if (!byId(id) || isHidden(id)) return;
            hidden = (hidden || []).slice(); hidden.push(id); save(SK.hidden, hidden);
            if (FAVS && FAVS.indexOf(id) >= 0) { FAVS = FAVS.filter(function (x) { return x !== id; }); save(SK.favs, FAVS); }
            var nm = byId(id); renderDock(); renderAll();
            var n = items().length; if (allIdx >= n) allIdx = Math.max(0, n - 1); paint();
            toast((nm ? nm.name : "App") + " ausgeblendet");
          }
          function unhideApp(id) {
            if (!isHidden(id)) return;
            hidden = hidden.filter(function (x) { return x !== id; }); save(SK.hidden, hidden);
            var nm = byId(id); renderDock();
            if (!hidden.length) showHidden = false;
            renderAll();
            var n = items().length; if (allIdx >= n) allIdx = Math.max(0, n - 1); paint();
            toast((nm ? nm.name : "App") + " eingeblendet");
          }

          /* ---- launcher settings (Einstellungen) ---- */
          var PREFS = [
            { key: "saver", label: "Bildschirmschoner", type: "choice",
              opts: [{ v: 0, l: "Aus" }, { v: 120000, l: "2 Min" }, { v: 300000, l: "5 Min" }, { v: 600000, l: "10 Min" }, { v: 900000, l: "15 Min" }] },
            { key: "variety", label: "Schoner-Bildwechsel", type: "choice",
              opts: [{ v: 0, l: "Aus" }, { v: 1, l: "An" }] },
            { key: "wall", label: "Hintergrund", type: "choice",
              opts: [{ v: 0, l: "Automatisch" }, { v: 1, l: "Morgen" }, { v: 2, l: "Tag" }, { v: 3, l: "Abend" }, { v: 4, l: "Nacht" }, { v: 5, l: "Schlicht" }] },
            { key: "resetfavs", label: "Favoriten zur\u00fccksetzen", type: "action" }
          ];
          var prefsIdx = 0;
          function prefCur(r) { return r.key === "saver" ? IDLE_MS : r.key === "variety" ? saverVariety : r.key === "wall" ? wallIdx : 0; }
          function prefValIndex(r) { var c = prefCur(r); for (var i = 0; i < r.opts.length; i++) if (r.opts[i].v === c) return i; return 0; }
          function applyPref(r, v) {
            if (r.key === "saver") { IDLE_MS = v; save(SK.saverDelay, v); }
            else if (r.key === "variety") { saverVariety = v; save(SK.saverVariety, v); }
            else if (r.key === "wall") { wallIdx = v; save(SK.wall, v); applyWall(); }
          }
          function doPrefAction(r) { if (r.key === "resetfavs") { FAVS = null; save(SK.favs, null); renderDock(); toast("Favoriten zur\u00fcckgesetzt"); } }
          function renderPrefs() { var host = gid("preflist"); host.textContent = "";
            PREFS.forEach(function (r) {
              var row = doc.createElement("div"); row.className = "prefrow";
              var lab = doc.createElement("div"); lab.className = "preflabel"; lab.textContent = r.label; row.appendChild(lab);
              var val = doc.createElement("div"); val.className = "prefval";
              if (r.type === "action") val.textContent = "Zur\u00fccksetzen \u203a";
              else val.innerHTML = '<span class="chv">\u25C0</span>' + r.opts[prefValIndex(r)].l + '<span class="chv">\u25B6</span>';
              row.appendChild(val); host.appendChild(row);
            });
            paintPrefs(); }
          function paintPrefs() { var rows = gid("preflist").children; for (var i = 0; i < rows.length; i++) rows[i].classList.toggle("focus", i === prefsIdx); }
          function openPrefs() { prefsIdx = 0; renderPrefs(); zone = "prefs"; gid("prefs").classList.add("on"); }
          function closePrefs() { zone = "content"; gid("prefs").classList.remove("on"); paint(); }
          function changePref(dir) { var r = PREFS[prefsIdx];
            if (r.type === "action") { doPrefAction(r); return; }
            var ni = (prefValIndex(r) + dir + r.opts.length) % r.opts.length; applyPref(r, r.opts[ni].v); renderPrefs(); }
          function handlePrefsKey(code) {
            if (code === K_UP) { prefsIdx = Math.max(0, prefsIdx - 1); paintPrefs(); }
            else if (code === K_DOWN) { prefsIdx = Math.min(PREFS.length - 1, prefsIdx + 1); paintPrefs(); }
            else if (code === K_LEFT) changePref(-1);
            else if (code === K_RIGHT) changePref(1);
            else if (code === K_OK) { var r = PREFS[prefsIdx]; if (r.type === "action") doPrefAction(r); else changePref(1); }
            else if (code === K_BACK || code === K_RETURN) closePrefs();
            else return false;
            return true; }

          /* ---- reorder (entered from the Fernseher menu) ---- */
          function beginMove() { var t = dock.children[idx[0]]; if (!t) return;
            FAVS = dockApps().map(function (a) { return a.id; });
            moving = { id: t.dataset.id, original: FAVS.slice() }; t.classList.add("moving");
            var mv = doc.createElement("div"); mv.className = "mv-move"; mv.textContent = "\u25C0\u00A0\u00A0\u00A0\u25B6"; t.appendChild(mv);
            toast("\u25c0 \u25b6 verschieben \u00b7 OK fertig"); }
          function layoutDock() { for (var k = 0; k < dock.children.length; k++) dock.children[k].style.left = (k * 224) + "px"; }
          function moveBy(dx) { var i = FAVS.indexOf(moving.id), j = i + dx; if (j < 0 || j >= FAVS.length) return;
            FAVS.splice(i, 1); FAVS.splice(j, 0, moving.id);
            var el = dock.children[i], other = dock.children[j];
            if (dx > 0) dock.insertBefore(other, el); else dock.insertBefore(el, other);
            layoutDock(); idx[0] = j; paint(); }
          function endMove(commit) { var el = dock.querySelector(".moving"); if (el) { el.classList.remove("moving"); var m = el.querySelector(".mv-move"), d = el.querySelector(".mv-del"); if (m) el.removeChild(m); if (d) el.removeChild(d); }
            if (commit) { save(SK.favs, FAVS); moving = null; paint(); toast("Startseite gespeichert"); return; }
            FAVS = moving.original; moving = null; renderDock(); }

          /* ---- activation ---- */
          function activate() {
            if (zone === "more") { openAll(); return; }
            var list = items(), i = zone === "all" ? allIdx : idx[tab], el = list[i]; if (!el) return;
            if (zone === "all") {
              if (el.dataset.hidetile) { openHidden(); return; }
              if (showHidden) { unhideApp(el.dataset.id); return; }
              launch(el.dataset.id); return;
            }
            if (tab === 0) { launch(el.dataset.id); return; }
            if (el._sourceId !== undefined) { switchSource(el._sourceId, el.querySelector(".t").textContent); return; }
            switch (el.dataset.action) {
              case "tvsettings": try { platform.openSettings(); } catch (e) { toast("Einstellungen nicht verf\u00fcgbar"); } break;
              case "all": openAll(); break;
              case "edit": tab = 0; zone = "content"; paint(); if (dock.children.length) beginMove(); break;
              case "prefs": openPrefs(); break;
            }
          }
          function onTab() { paint(); }

          /* ---- keys (vendor key-down, gated to the Launcher route) ---- */
          var okHeld = false, okFired = false, holdTimer = null;
          function okLongFire() {
            okFired = true;
            if (zone === "all") { if (showHidden) return; var el = items()[allIdx]; if (el && !el.dataset.hidetile) hideApp(el.dataset.id); }
            else if (zone === "content" && tab === 0 && dock.children.length) { beginMove(); }
          }
          function handleKey(code) {
            if (code === K_SOURCE) {   // Source button -> jump to the Eingänge (inputs) tab
              if (moving) endMove(false);
              var ov = gid("all"); if (ov) ov.classList.remove("on");
              var pv = gid("prefs"); if (pv) pv.classList.remove("on");
              tab = 1; zone = "content"; idx[1] = 0; paint(); return true;
            }
            if (code === K_APPS) {   // Apps button -> open Alle Apps
              if (moving) endMove(false);
              var pv3 = gid("prefs"); if (pv3) pv3.classList.remove("on");
              openAll();
              return true;
            }
            if (moving) {
              if (code === K_LEFT) moveBy(-1);
              else if (code === K_RIGHT) moveBy(1);
              else if (code === K_BACK || code === K_RETURN) endMove(false);
              else if (code === K_OK) { if (!okHeld) endMove(true); }
              else return false;
              return true;
            }
            if (zone === "prefs") return handlePrefsKey(code);
            if (code === K_FAV) {   // custom (heart+) button -> toggle favourite on the focused app
              var fel;
              if (zone === "all") { if (showHidden) return true; fel = items()[allIdx]; if (fel && !fel.dataset.hidetile) toggleFav(fel.dataset.id); return true; }
              if (zone === "content" && tab === 0) { fel = items()[idx[0]]; if (fel) toggleFav(fel.dataset.id); return true; }
              return false;
            }
            var cols = zone === "all" ? 8 : (tab === 0 ? 99 : 4), n = items().length;
            if (code === K_OK) { if (!okHeld) { okHeld = true; okFired = false; clearTimeout(holdTimer); holdTimer = setTimeout(okLongFire, 350); } return true; }
            if (code === K_LEFT) {
              if (zone === "more") return true;
              if (zone === "tabs") { tab = Math.max(0, tab - 1); onTab(); }
              else if (zone === "all") { if (allIdx % cols) allIdx--; }
              else if (idx[tab] % cols) idx[tab]--;
            } else if (code === K_RIGHT) {
              if (zone === "more") return true;
              if (zone === "tabs") { tab = Math.min(2, tab + 1); onTab(); }
              else if (zone === "all") { if (allIdx % cols < cols - 1 && allIdx < n - 1) allIdx++; }
              else if (idx[tab] % cols < cols - 1 && idx[tab] < n - 1) idx[tab]++;
            } else if (code === K_UP) {
              if (zone === "more") zone = "content";
              else if (zone === "all") { if (allIdx >= cols) allIdx -= cols; }
              else if (zone === "content") { if (tab !== 0 && idx[tab] >= cols) idx[tab] -= cols; else zone = "tabs"; }
            } else if (code === K_DOWN) {
              if (zone === "tabs") { if (items().length) zone = "content"; }
              else if (zone === "all") { if (allIdx + cols < n) allIdx += cols; }
              else if (tab !== 0 && idx[tab] + cols < n) idx[tab] += cols;
              else if (zone === "content" && tab === 0) zone = "more";
            } else if (code === K_BACK || code === K_RETURN) {
              if (zone === "all") { if (showHidden) closeHidden(); else closeAll(); return true; }
              if (zone === "more") { zone = "content"; }
              else if (zone === "tabs" || tab !== 0) { tab = 0; zone = "content"; onTab(); }
              else { idx[0] = 0; }
            } else { return false; }
            paint(); return true;
          }

          /* ---- one-time recommended-hide migration (reversible via the hidden view) ---- */
          var HIDE_SEED_KEY = "cleanhome.hideseed.v2";
          var RECO_HIDE = [/ads?\s*privacy/i, /richtlinien/i, /e-?manual/i, /art\s*gallery/i,
            /^media$/i, /public\s*value/i, /smart\s*life/i, /^v\s*home$/i, /tv\s*browser/i,
            /^chili$/i, /maxdome/i, /rakuten/i, /triller/i, /toongoggles/i, /haystack/i, /uefa/i,
            /^nba$/i, /xbox/i, /pluto/i, /zattoo/i, /waipu/i, /o2\s*tv/i, /^wow$/i, /accuweather/i];
          function applyHideSeed() {
            if (load(HIDE_SEED_KEY, 0) || !APPS.length) return;
            var h = (hidden || []).slice(), changed = false;
            APPS.forEach(function (a) {
              if (h.indexOf(a.id) >= 0) return;
              for (var i = 0; i < RECO_HIDE.length; i++) if (RECO_HIDE[i].test(a.name)) { h.push(a.id); changed = true; break; }
            });
            if (changed) { hidden = h; save(SK.hidden, hidden); }
            save(HIDE_SEED_KEY, 1);
          }

          /* ---- platform wiring ---- */
          var platform = root.AlvidaaNativePlatform(sdk, function (data) {
            var fresh = normalize(data.apps);
            if (fresh.length || !APPS.length) {
              if (JSON.stringify(fresh) !== JSON.stringify(APPS)) { APPS = fresh;
                if (hidden === null) { hidden = APPS.filter(isStore).map(function (a) { return a.id; }); save(SK.hidden, hidden); }
                applyHideSeed();
                renderDock(); }
            }
            SOURCES = (data.sources || []).filter(function (s) { return s && s.sourceId != null; }).map(function (s) {
              return { rawId: s.sourceId, name: cleanName(s.sourceName || s.name), connected: signalOf(s) };
            });
            renderInputs();
            if (!APPS.length && data.waiting) setStatus("Lade Apps \u2026");
            if (data.errors && data.errors.length && !APPS.length) setStatus("Apps nicht erreichbar");
          });

          /* ---- key listener (one listener; vendor key-down) ---- */
          var _lastKey = -1, _lastKeyAt = 0;
          this._keyDown = function (event) {
            var now = Date.now();
            if (event.keyCode === _lastKey && (now - _lastKeyAt) < 60) return;
            _lastKey = event.keyCode; _lastKeyAt = now;
            vm._lastActive = now;
            if (vm._saver) { exitSaver(); if (event.preventDefault) event.preventDefault(); if (event.stopPropagation) event.stopPropagation(); return; }
            if (!sdk.router || !sdk.router.isCurrentPathEqualTo || sdk.router.isCurrentPathEqualTo("/Launcher")) {
              if (handleKey(event.keyCode)) { if (event.preventDefault) event.preventDefault(); if (event.stopPropagation) event.stopPropagation(); }
            }
          };
          doc.body.addEventListener("key-down", this._keyDown);
          this._keyUp = function (event) {
            if (event.keyCode !== K_OK) return;
            clearTimeout(holdTimer);
            var wasHeld = okHeld, fired = okFired; okHeld = false; okFired = false;
            if (!wasHeld || fired || moving) return;
            if (!sdk.router || !sdk.router.isCurrentPathEqualTo || sdk.router.isCurrentPathEqualTo("/Launcher")) {
              if (zone === "tabs") { zone = "content"; paint(); }
              else activate();
            }
          };
          doc.body.addEventListener("key-up", this._keyUp);
          this._resizeFit = function () { var s = Math.min((root.innerWidth || 1920) / 1920, (root.innerHeight || 1080) / 1080);
            var r = gid("root"); r.style.transform = "scale(" + s + ")";
            r.style.left = ((root.innerWidth || 1920) - 1920 * s) / 2 + "px"; r.style.top = ((root.innerHeight || 1080) - 1080 * s) / 2 + "px"; };
          if (root.addEventListener) root.addEventListener("resize", this._resizeFit);

          /* ---- boot ---- */
          this._resizeFit(); applyWall(); tick(); renderDock(); renderInputs();
          vm._lastActive = Date.now(); vm._saver = false;
          this._clockT = setInterval(function () { tick(); applyWall();
            var now = Date.now();
            if (!vm._saver) { if (IDLE_MS > 0 && vm._running && !doc.hidden && (now - vm._lastActive) >= IDLE_MS) enterSaver(); }
            else if (now >= vm._nextDrift) { driftSaver(false); if (saverVariety) cycleSaverWall(); vm._nextDrift = now + DRIFT_MS; } }, 1000);
          this._running = true;
          try { platform.start(); } catch (e) {}

          function goHome() {   // reset to the Apps home (used on wake from standby / route re-entry)
            exitSaver(); vm._lastActive = Date.now();
            if (moving) endMove(false);
            if (zone === "all") closeAll();
            var pf = gid("prefs"); if (pf) pf.classList.remove("on");
            tab = 0; zone = "content"; idx[0] = 0; idx[1] = 0; idx[2] = 0; allIdx = 0;
            tick(); applyWall(); paint();
          }
          function wake() {
            if (!vm._running) { vm._running = true; try { platform.start(); } catch (e) {} }
            goHome();
          }
          this._pause = function () { if (!vm._running) return; vm._running = false; exitSaver(); try { platform.stop(); } catch (e) {} };
          this._resume = function () { wake(); };
          this._visHandler = function () {   // Page Visibility: TV standby -> hidden, wake -> visible
            if (doc.hidden) { vm._hidden = true; return; }
            if (vm._hidden) { vm._hidden = false; wake(); }
          };
          if (doc.addEventListener) doc.addEventListener("visibilitychange", this._visHandler);
          this._teardown = function () {
            try { platform.stop(); } catch (e) {}
            clearInterval(vm._clockT);
            doc.body.removeEventListener("key-down", vm._keyDown);
            doc.body.removeEventListener("key-up", vm._keyUp);
            if (doc.removeEventListener) doc.removeEventListener("visibilitychange", vm._visHandler);
            if (root.removeEventListener) root.removeEventListener("resize", vm._resizeFit);
          };
        }
      }
    };
  }
  root.AlvidaaNativeComponent = create;
}(typeof self !== "undefined" ? self : this));
