const { agents } = require('../src/services/agents');
const { loadGeminiCredentials, selectCredential } = require('../src/services/geminiService');

const pairEnv = [
  'GEMINI_API_KEY_PAIR_1',
  'GEMINI_API_KEY_PAIR_2',
  'GEMINI_API_KEY_PAIR_3',
  'GEMINI_API_KEY_PAIR_4',
];

describe('Gemini credential pairing for the eight registered agents', () => {
  const previous = new Map();

  beforeEach(() => {
    for (const [index, name] of pairEnv.entries()) {
      previous.set(name, process.env[name]);
      process.env[name] = `test-pair-key-${index + 1}`;
    }
  });

  afterEach(() => {
    for (const name of pairEnv) {
      if (previous.get(name) === undefined) delete process.env[name];
      else process.env[name] = previous.get(name);
      previous.delete(name);
    }
  });

  test('assigns each pair credential to exactly two registered agents', () => {
    const pairs = [
      ['pair1', ['preguntale', 'accesibilidad'], 'test-pair-key-1'],
      ['pair2', ['itinerario', 'maleta'], 'test-pair-key-2'],
      ['pair3', ['presupuesto', 'recuerdos'], 'test-pair-key-3'],
      ['pair4', ['moderacion', 'privacidad'], 'test-pair-key-4'],
    ];
    const registered = agents.filter((agent) => agent.kind === 'registered');
    const credentials = loadGeminiCredentials({ key: 'test-default-key' });

    expect(registered).toHaveLength(8);
    for (const [slot, ids, expectedKey] of pairs) {
      const members = registered.filter((agent) => agent.credentialSlot === slot);
      expect(members.map((agent) => agent.id).sort()).toEqual([...ids].sort());
      expect(members).toHaveLength(2);
      expect(members.every((agent) => selectCredential(credentials, agent.credentialSlot)?.key === expectedKey)).toBe(true);
    }
  });
});
