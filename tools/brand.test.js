// Ayarlar tepesindeki marka kartı: logo + ad + sürüm; sürüm metni HTML'e elle yazılmaz.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const read = (p) => fs.readFileSync(path.join(__dirname, '..', 'www', p), 'utf8');

test('Ayarlar içeriğinin ilk öğesi marka kartıdır', () => {
  const modal = read('index.html').split('id="settingsModal"')[1];
  const card = modal.indexOf('id="settingsBrandCard"');
  assert.ok(card > 0, 'marka kartı yok');
  assert.ok(card < modal.indexOf('<section'), 'kart ilk bölümden önce olmalı');
});

test('Karttaki sürüm boş gelir ve app.currentVersion ile doldurulur', () => {
  assert.match(read('index.html'), /id="settingsBrandVersion"[^>]*><\/span>/);
  assert.match(read('js/app.js'), /set\("settingsBrandVersion", this\.currentVersion\)/);
});

test('Ayarlar üst satırında ikinci sürüm rozeti yoktur', () => {
  const head = read('index.html').split('id="settingsModal"')[1].split('id="settingsBrandCard"')[0];
  assert.doesNotMatch(head, /v\d+\.\d+\.\d+/);
});
