import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export const GITLINKS_NAME = 'GITLINKS.json';

function git(root, args) {
  return execFileSync('git', args, { cwd: root, encoding: 'utf8', windowsHide: true,
    maxBuffer: 8 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });
}

export function inspectGitlinks(root) {
  const links = [];
  for (const row of git(root, ['ls-files', '--stage', '-z']).split('\0').filter(Boolean)) {
    const match = row.match(/^(\d{6}) ([0-9a-f]{40}|[0-9a-f]{64}) ([0-3])\t([\s\S]+)$/);
    assert.ok(match && match[3] === '0', 'Index Git invalide ou non fusionné');
    if (match[1] !== '160000') continue;
    const relative = match[4];
    assert.ok(!relative.includes('\\') && !path.posix.isAbsolute(relative) &&
      !relative.split('/').some(part => !part || part === '.' || part === '..'), 'Chemin de sous-module dangereux');
    links.push({ path: relative, commit: match[2] });
  }
  links.sort((a,b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
  assert.equal(new Set(links.map(link => link.path)).size, links.length, 'Gitlinks dupliqués');
  for (const link of links) {
    const location = path.join(root, link.path);
    let stat;
    try { stat = fs.lstatSync(location); } catch (error) {
      if (error.code === 'ENOENT') continue;
      throw error;
    }
    assert.ok(stat.isDirectory() && !stat.isSymbolicLink(), 'Sous-module invalide: ' + link.path);
    assert.equal(fs.realpathSync(location), path.join(fs.realpathSync(root), link.path), 'Sous-module hors projet');
    if (!fs.readdirSync(location).length) continue; // intentional empty placeholder
    assert.ok(fs.existsSync(path.join(location, '.git')), 'Sous-module non initialisé mais non vide: ' + link.path);
    assert.equal(fs.realpathSync(git(location, ['rev-parse', '--show-toplevel']).trim()),
      fs.realpathSync(location), 'Sous-module sans dépôt propre');
    assert.equal(git(location, ['rev-parse', 'HEAD']).trim(), link.commit, 'Commit de sous-module différent');
    assert.equal(git(location, ['status', '--porcelain', '--untracked-files=all', '--ignore-submodules=none']).trim(),
      '', 'Sous-module modifié');
  }
  return { links, paths: new Set(links.map(link => link.path)),
    bytes: Buffer.from(JSON.stringify({ schemaVersion: 1, gitlinks: links }, null, 2) + '\n') };
}

export function syncGitlinkInventory(root, inventory, { write = false } = {}) {
  const location = path.join(root, GITLINKS_NAME);
  let stat;
  try { stat = fs.lstatSync(location); } catch (error) { if (error.code !== 'ENOENT') throw error; }
  assert.ok(!stat || (stat.isFile() && !stat.isSymbolicLink()), 'Inventaire Gitlinks invalide');
  if (write) fs.writeFileSync(location, inventory.bytes);
  else {
    assert.ok(stat, 'Inventaire Gitlinks absent');
    assert.deepEqual(fs.readFileSync(location), inventory.bytes, 'Inventaire des Gitlinks incorrect');
  }
}
