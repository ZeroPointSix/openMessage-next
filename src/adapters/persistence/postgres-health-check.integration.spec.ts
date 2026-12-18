import assert from 'node:assert/strict';
import test from 'node:test';
import postgres from 'postgres';
import { checkPostgresHealth } from './postgres-health-check.ts';

const databaseUrl = process.env.TEST_DATABASE_URL;

test('database health probes the real database without requiring business data', {
  skip: !databaseUrl,
}, async () => {
  const db = postgres(databaseUrl ?? '', { ssl: false });
  try {
    assert.equal(await checkPostgresHealth(db), true);
  } finally {
    await db.end({ timeout: 1 });
  }
});

test('database health returns false when PostgreSQL is unreachable', async () => {
  const db = postgres('postgres://test:test@127.0.0.1:1/test', { connect_timeout: 1 });
  try {
    assert.equal(await checkPostgresHealth(db), false);
  } finally {
    await db.end({ timeout: 1 });
  }
});
