const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..', '..');
const readWorkflow = (file) => JSON.parse(fs.readFileSync(path.join(root, 'n8n', file), 'utf8'));

test('los flujos n8n son importables, no incluyen credenciales y evitan guardar ejecuciones', () => {
  for (const file of ['bienvenida.json', 'baja.json', 'tipo-cambio.json']) {
    const workflow = readWorkflow(file);
    assert.equal(workflow.active, false, `${file} debe activarse solo tras configurar credenciales`);
    assert.ok(Array.isArray(workflow.nodes) && workflow.nodes.length > 0, `${file} debe tener nodos`);
    assert.equal(workflow.settings?.saveDataSuccessExecution, 'none');
    assert.equal(workflow.settings?.saveDataErrorExecution, 'none');
    assert.equal(workflow.settings?.saveManualExecutions, false);
    const nodeNames = new Set(workflow.nodes.map((node) => node.name));
    for (const [source, outputs] of Object.entries(workflow.connections ?? {})) {
      assert.ok(nodeNames.has(source), `${file} conecta desde un nodo inexistente: ${source}`);
      for (const group of Object.values(outputs)) {
        for (const branch of group) {
          for (const edge of branch) assert.ok(nodeNames.has(edge.node), `${file} conecta hacia un nodo inexistente: ${edge.node}`);
        }
      }
    }
    for (const node of workflow.nodes) {
      assert.equal(Object.hasOwn(node, 'credentials'), false, `${file}/${node.name} no debe exportar credenciales`);
      assert.equal(/(?:Bearer\s+[A-Za-z0-9_-]{32,}|AIza[\w-]{30,})/.test(JSON.stringify(node)), false,
        `${file}/${node.name} parece contener un secreto`);
    }
  }
});

test('los webhooks n8n validan los eventos sanitizados enviados por RUTEA', () => {
  const expectations = [
    ['bienvenida.json', 'rutea-bienvenida', 'onboarding'],
    ['baja.json', 'rutea-baja-confirmada', 'removed'],
  ];
  for (const [file, webhookPath, eventType] of expectations) {
    const workflow = readWorkflow(file);
    const webhook = workflow.nodes.find((node) => node.type === 'n8n-nodes-base.webhook');
    const validator = workflow.nodes.find((node) => node.type === 'n8n-nodes-base.code');
    assert.equal(webhook?.parameters?.path, webhookPath);
    assert.equal(webhook?.parameters?.authentication, 'headerAuth');
    assert.match(validator?.parameters?.jsCode || '', new RegExp(`body\\?\\.type\\s*!==\\s*['\"]${eventType}['\"]`));
  }
  const onboarding = readWorkflow('bienvenida.json').nodes.find((node) => node.type === 'n8n-nodes-base.code').parameters.jsCode;
  assert.match(onboarding, /body\.role\s*!==\s*['\"]traveler['\"]/);
  assert.match(onboarding, /typeof body\.termsVersion\s*!==\s*['\"]string['\"]/);
  assert.doesNotMatch(onboarding, /email|password|userId/i);
  const automation = fs.readFileSync(path.join(root, 'backend', 'src', 'services', 'automation.js'), 'utf8');
  const authController = fs.readFileSync(path.join(root, 'backend', 'src', 'controllers', 'auth.controller.js'), 'utf8');
  const governanceController = fs.readFileSync(path.join(root, 'backend', 'src', 'controllers', 'governance.controller.js'), 'utf8');
  assert.match(automation, /Authorization:\s*'Bearer '\s*\+\s*secret/);
  assert.match(authController, /type:\s*'onboarding',\s*role:\s*'traveler',\s*termsVersion/);
  assert.match(governanceController, /type:\s*'removed'/);
  assert.match(automation, /new URL\('rutea-baja-confirmada',\s*process\.env\.N8N_WEBHOOK_URL\)/);
});

test('el flujo diario de Hacienda está preparado para URL pública, no localhost', () => {
  const workflow = readWorkflow('tipo-cambio.json');
  const request = workflow.nodes.find((node) => node.type === 'n8n-nodes-base.httpRequest');
  assert.match(request.parameters.url, /^https:\/\/CONFIGURAR-RUTEA-API\/api\/internal\/exchange-rate\/refresh$/);
  assert.equal(/localhost|127\.0\.0\.1/.test(request.parameters.url), false);
  assert.equal(request.parameters.authentication, 'genericCredentialType');
  assert.equal(request.parameters.genericAuthType, 'httpHeaderAuth');
  assert.ok(workflow.nodes.some((node) => node.type === 'n8n-nodes-base.scheduleTrigger'));
});
