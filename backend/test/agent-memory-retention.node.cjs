const assert = require('node:assert/strict');
const { test } = require('node:test');
const { purgeExpiredMessages } = require('../src/services/agents/memoryService');

test('retención borra conversaciones vencidas y actualiza el resumen de las vigentes', async () => {
  const calls = [];
  const database = { async query(sql) {
    calls.push(String(sql));
    if (String(sql).startsWith('delete from rutea.agent_messages')) return { rowCount: 2, rows: [] };
    if (String(sql).includes('delete from rutea.agent_conversations')) return { rowCount: 1, rows: [] };
    return { rowCount: 1, rows: [] };
  } };
  const removed = await purgeExpiredMessages(database);
  assert.equal(removed, 3);
  assert.match(calls[0], /expires_at <= now\(\)/);
  assert.match(calls[1], /not exists[\s\S]*message\.expires_at > now\(\)/);
  assert.match(calls[2], /set message_count = \([\s\S]*summary = \([\s\S]*where exists/);
});
