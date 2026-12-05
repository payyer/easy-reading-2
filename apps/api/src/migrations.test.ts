import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
it('assigns a unique increasing timestamp to each migration', () => {
  const names = readdirSync(new URL('../prisma/migrations/', import.meta.url))
    .filter((name) => /^\d{14}_/.test(name))
    .sort();
  const timestamps = names.map((name) => name.slice(0, 14));
  expect(new Set(timestamps).size).toBe(names.length);
  expect(
    names.findIndex((name) => name.endsWith('_refresh_tokens')),
  ).toBeGreaterThan(names.findIndex((name) => name.endsWith('_initial')));
});
it('guards the Google-only schema change against existing users before dropping the old column', () => {
  const sql = readFileSync(
    new URL(
      '../prisma/migrations/20261204000002_google_only/migration.sql',
      import.meta.url,
    ),
    'utf8',
  );
  expect(sql).toContain('BEGIN;');
  expect(sql).toContain('LOCK TABLE "User" IN ACCESS EXCLUSIVE MODE');
  expect(sql).toContain('IF EXISTS (SELECT 1 FROM "User")');
  expect(sql.indexOf('RAISE EXCEPTION')).toBeLessThan(
    sql.indexOf('DROP COLUMN'),
  );
  expect(sql).toContain('"googleSub" TEXT NOT NULL');
  expect(sql).toContain('CREATE UNIQUE INDEX "User_googleSub_key"');
  expect(sql).not.toMatch(/\b(DELETE|TRUNCATE)\b/);
});
