#!/usr/bin/env node
'use strict';
// Build the Clean Home (DE) native candidate: private stock bundle + our parts.
// The owner's clean-home wallpapers (launcher/bg/*.jpg) are inlined as JPEG data
// URIs so the launcher stays one self-contained offline file. The stock bundle
// is vendor code and never enters the repo, so the expected sha256 is required.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { hash } = require('./native-trial.cjs');
const PARTS = ['native-platform.js', 'native-cleanhome.js', 'native-entry.js'];
const MARKER = 'ALVIDAA_NATIVE_HOME_V1';
// time-of-day wallpaper keys (used by native-cleanhome.js) -> source JPEGs
// Time-of-day scenes, 1:1 with the owner's four images (sunrise 06h / midday 12h /
// sunset 17h / night 21h; thresholds in native-cleanhome.js timeOfDayWall).
const WALLS = { 'mountain-sunrise': 'scene-morning.jpg', 'mountain-midday': 'scene-day.jpg',
  'mountain-sunset': 'scene-evening.jpg', 'mountain-night': 'scene-night.jpg' };
const BG_DIR = path.resolve(__dirname, '../../launcher/bg');

function wallArt() {
  const map = {};
  for (const [id, file] of Object.entries(WALLS)) {
    const f = path.join(BG_DIR, file);
    if (fs.existsSync(f)) map[id] = 'data:image/jpeg;base64,' + fs.readFileSync(f).toString('base64');
  }
  assert.equal(Object.keys(map).length, Object.keys(WALLS).length, 'missing time-of-day wallpapers under ' + BG_DIR);
  return 'self.AlvidaaCleanWalls=' + JSON.stringify(map) + ';';
}

function build(stockFile, output, expect, options) {
  assert.match(String(expect || ''), /^[0-9a-f]{64}$/, 'expected sha256 of the stock bundle is required');
  const stock = fs.readFileSync(stockFile);
  assert.equal(hash(stock), expect, 'stock bundle does not match the pinned revision');
  const candidate = '/* ' + MARKER + '\n * variant: native-cleanhome.js\n */\n' + wallArt() + '\n' +
    stock + '\n;\n' +
    PARTS.map(file => fs.readFileSync(path.join(__dirname, file), 'utf8')).join('\n;\n');
  new vm.Script(candidate, { filename: 'native-candidate.js' });
  if (output) {
    const target = path.resolve(output);
    const privateRoot = path.resolve(__dirname, '../../firmware') + path.sep;
    assert.ok(target.startsWith(privateRoot) || target.startsWith('/tmp/'),
      'vendor-containing output must stay private');
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, candidate, { mode: 0o600 });
    fs.chmodSync(target, 0o600);
  }
  return candidate;
}

if (require.main === module) {
  const [stock, output, expect] = process.argv.slice(2);
  assert.ok(stock && output && expect,
    'Usage: build-native-cleanhome.cjs private-stock.js private-output.js <expected-sha256>');
  const candidate = build(stock, output, expect);
  console.log('Built Clean Home native candidate: ' + Buffer.byteLength(candidate) +
    ' bytes; sha256 ' + hash(candidate));
}
module.exports = { build, PARTS, MARKER };
