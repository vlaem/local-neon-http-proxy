import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';

const endpoint = 'http://127.0.0.1:4444/sql';
const query = async (sql, user = 'postgres', password = 'postgres') => {
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Neon-Connection-String': `postgres://${user}:${password}@db.localtest.me:5432/main`,
      'Neon-Pool-Opt-In': 'true',
    },
    body: JSON.stringify({ query: sql, params: [] }),
  });
  await response.arrayBuffer();
  return response.status;
};

test('pooled HTTP requests use current credentials and login permissions', async (t) => {
  const role = 'local_test_' + randomUUID().replaceAll('-', '');
  const first = randomUUID();
  const second = randomUUID();
  assert.equal(await query(`CREATE ROLE ${role} LOGIN PASSWORD '${first}'`), 200);
  t.after(async () => assert.equal(await query(`DROP ROLE ${role}`), 200));

  assert.equal(await query('SELECT 1', role, first), 200);
  assert.equal(await query('SELECT 1', role, second), 400);
  assert.equal(await query(`ALTER ROLE ${role} PASSWORD '${second}'`), 200);
  assert.equal(await query('SELECT 1', role, first), 400);
  assert.equal(await query('SELECT 1', role, second), 200);
  assert.equal(await query(`ALTER ROLE ${role} NOLOGIN`), 200);
  assert.equal(await query('SELECT 1', role, second), 400);
});
