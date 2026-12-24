// Önceden derlenmiş www/css/tailwind.css, kaynaklardan (www/) yeniden üretilenle aynı olmalı.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const OUTPUT = path.join(ROOT, 'www', 'css', 'tailwind.css');
const CLI = require.resolve('tailwindcss/lib/cli.js', { paths: [__dirname] });

test('www/css/tailwind.css güncel (npm --prefix tools run css)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tamvakti-css-'));
  const tmp = path.join(dir, 'tailwind.css');
  try {
    execFileSync(process.execPath, [
      CLI,
      '-c', path.join(__dirname, 'tailwind.config.js'),
      '-i', path.join(__dirname, 'tailwind.input.css'),
      '-o', tmp,
    ], { cwd: __dirname, stdio: 'pipe' });
    const built = fs.readFileSync(tmp, 'utf8');
    const committed = fs.readFileSync(OUTPUT, 'utf8');
    assert.equal(committed, built, 'www/css/tailwind.css bayat: npm --prefix tools run css');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
