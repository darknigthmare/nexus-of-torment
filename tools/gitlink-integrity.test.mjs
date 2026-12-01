import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

test('manifest keeps ordinary bytes and exact optional Gitlinks distinct', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'nexus-integrity-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const run = (cmd, args) => spawnSync(cmd, args, { cwd: root, encoding: 'utf8', windowsHide: true });
  const git = (...args) => { const r = run('git', args); assert.equal(r.status, 0, r.stderr); };
  const verify = (...args) => run(process.execPath, ['tools/manifest.mjs', ...args]);
  const pin = '1'.repeat(40);
  git('init', '-q');
  fs.mkdirSync(path.join(root, 'tools'));
  for (const name of ['manifest.mjs', 'gitlink-integrity.mjs']) {
    fs.copyFileSync(fileURLToPath(new URL(name, import.meta.url)), path.join(root, 'tools', name));
  }
  fs.writeFileSync(path.join(root, '.gitattributes'), '* -text\n*.mjs text eol=lf\n*.json text eol=lf\n');
  fs.writeFileSync(path.join(root, 'ordinary.txt'), 'original');
  git('add', 'tools', '.gitattributes', 'ordinary.txt');
  git('update-index', '--add', '--cacheinfo', '160000,' + pin + ',optional');
  fs.mkdirSync(path.join(root, 'optional'));
  const r = verify();
  assert.equal(r.status, 0, r.stderr);
  git('add', 'MANIFEST.sha256', 'GITLINKS.json');
  assert.equal(verify('--check').status, 0);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(root,'GITLINKS.json'),'utf8')).gitlinks, [{path:'optional',commit:pin}]);
  assert.doesNotMatch(fs.readFileSync(path.join(root,'MANIFEST.sha256'),'utf8'), /  \.\/optional\n/);
  git('update-index', '--cacheinfo', '160000,' + '2'.repeat(40) + ',optional');
  assert.notEqual(verify('--check').status, 0);
  git('update-index', '--cacheinfo', '160000,' + pin + ',optional');
  fs.writeFileSync(path.join(root,'optional','extra.txt'),'unexpected');
  assert.notEqual(verify('--check').status, 0);
  fs.rmSync(path.join(root,'optional','extra.txt'));
  fs.writeFileSync(path.join(root,'ordinary.txt'),'changed');
  assert.notEqual(verify('--check').status, 0);
  fs.writeFileSync(path.join(root,'ordinary.txt'),'original');
  fs.writeFileSync(path.join(root,'extra.txt'),'unexpected');
  assert.notEqual(verify('--check').status, 0);
  fs.rmSync(path.join(root,'extra.txt'));
  assert.equal(verify('--check').status, 0);
});
