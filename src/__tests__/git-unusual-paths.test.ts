import { describe, it, expect, afterAll } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { execa } from 'execa';
import { changedFilesBetween, fileTree, headSha, listFiles, trackedRoots } from '../git.js';
import { apiSurface } from '../core/context.js';
import type { Repo } from '../schemas.js';

/*
 * `git ls-files` C-quotes any path with a byte outside printable ASCII unless
 * told otherwise: `docs/café.md` comes back as `"docs/caf\303\251.md"`. Read
 * line by line, that is a path that does not exist, and its first segment is
 * `"docs` - so a directory holding only such files was not a tracked root and
 * every planned path under it was refused. Real git, because the quoting is
 * git's.
 */

const dirs: string[] = [];
afterAll(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })));

async function repo(): Promise<Repo> {
  const dir = mkdtempSync(join(tmpdir(), 'sa-paths-'));
  dirs.push(dir);
  const g = (...a: string[]) => execa('git', a, { cwd: dir });
  await g('init', '-q', '-b', 'main');
  await g('config', 'user.email', 't@t');
  await g('config', 'user.name', 't');
  await g('config', 'commit.gpgsign', 'false');
  // The default, stated so a developer's global config cannot hide the bug.
  await g('config', 'core.quotePath', 'true');
  mkdirSync(join(dir, 'docs'));
  writeFileSync(join(dir, 'docs', 'café.md'), 'x\n');
  writeFileSync(join(dir, 'plain.ts'), 'x\n');
  await g('add', '.');
  await g('commit', '-q', '-m', 'base');
  return { id: 'paths', path: dir, branch: 'main' } as unknown as Repo;
}

describe('tracked paths outside plain ASCII', () => {
  it('listFiles returns the real path, not git\'s quoted form', async () => {
    expect((await listFiles(await repo())).sort()).toEqual(['docs/café.md', 'plain.ts']);
  });

  it('trackedRoots counts the directory such a file lives in', async () => {
    expect([...(await trackedRoots(await repo()))].sort()).toEqual(['docs', 'plain.ts']);
  });

  it('fileTree shows the model the path it would have to write', async () => {
    expect(await fileTree(await repo())).toContain('docs/café.md');
  });

  it('changedFilesBetween names the file a commit touched', async () => {
    const r = await repo();
    expect(await changedFilesBetween(r, null, (await headSha(r))!)).toContain('docs/café.md');
  });

  it('apiSurface can read such a file to describe it', async () => {
    const r = await repo();
    writeFileSync(join(r.path, 'docs', 'naïve.ts'), 'export function naiveThing() {}\n');
    await execa('git', ['add', '.'], { cwd: r.path });
    expect(await apiSurface(r)).toContain('naiveThing');
  });
});
