import { describe, it, expect, afterAll } from 'vitest';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/*
 * open() made sure the checkout's data/ existed, not the directory of the file
 * it was about to open. A SHANAUTO_DB pointing into a folder that did not exist
 * yet - a fresh scratch path, a new instance - failed with SQLite's "unable to
 * open database file", and created an empty data/ in the checkout on the way.
 */
const dir = mkdtempSync(join(tmpdir(), 'sa-ledger-loc-'));
const file = join(dir, 'not', 'yet', 'there', 'shanauto.db');
process.env.SHANAUTO_DB = file;

const ledger = await import('../ledger.js');

afterAll(() => {
  ledger.closeForTest();
  rmSync(dir, { recursive: true, force: true });
});

describe('the ledger at a redirected path', () => {
  it('creates the folder it lives in', () => {
    expect(() => ledger.open()).not.toThrow();
    expect(existsSync(file)).toBe(true);
  });
});
