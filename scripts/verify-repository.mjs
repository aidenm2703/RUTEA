import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const failures = [];
const trackedResult = spawnSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' });
if (trackedResult.status !== 0) {
  console.error('No se pudo leer el índice de Git para verificar archivos sensibles.');
  process.exit(1);
}

const trackedFiles = trackedResult.stdout.split('\0').filter(Boolean);
const isSecretEnvPath = (file) => file.replaceAll('\\', '/').split('/').some((part) =>
  part === 'env' || (part.startsWith('.env') && !['.env.example', '.env.sample'].includes(part)));
const secretEnvFiles = trackedFiles.filter(isSecretEnvPath);
if (secretEnvFiles.length) failures.push(`Archivos de entorno rastreados por Git: ${secretEnvFiles.join(', ')}`);

const templatePath = path.join(root, 'backend', '.env.example');
const template = fs.readFileSync(templatePath, 'utf8');
const templateVariables = new Map(template.split(/\r?\n/).flatMap((line) => {
  const match = line.match(/^\s*([A-Z][A-Z0-9_]*)=(.*)$/);
  return match ? [[match[1], match[2].trim()]] : [];
}));
const missingTemplateKeys = new Set();
const sourceFiles = [];
function collectJavaScript(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) collectJavaScript(target);
    else if (entry.isFile() && entry.name.endsWith('.js')) sourceFiles.push(target);
  }
}
collectJavaScript(path.join(root, 'backend', 'src'));
collectJavaScript(path.join(root, 'backend', 'scripts'));
for (const file of sourceFiles) {
  const source = fs.readFileSync(file, 'utf8');
  for (const match of source.matchAll(/process\.env(?:\.([A-Z][A-Z0-9_]*)|\[['"]([A-Z][A-Z0-9_]*)['"]\])/g)) {
    const variable = match[1] || match[2];
    if (!templateVariables.has(variable) && !['NODE_ENV', 'PORT'].includes(variable)) missingTemplateKeys.add(variable);
  }
}
if (missingTemplateKeys.size) failures.push(`Variables usadas por backend y ausentes en backend/.env.example: ${[...missingTemplateKeys].sort().join(', ')}`);

const secretLikeVariables = /(?:_API_KEY(?:_PAIR_\d+|_[A-Z]+)?|_KEY|_TOKEN|_SECRET|_PASSWORD)$/;
const nonEmptySecretExamples = [...templateVariables]
  .filter(([name, value]) => secretLikeVariables.test(name) && value !== '')
  .map(([name]) => name);
if (nonEmptySecretExamples.length) failures.push(`La plantilla debe dejar vacías las variables secretas: ${nonEmptySecretExamples.join(', ')}`);

const credentialPatterns = [
  /AIza[\w-]{30,}/,
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
  /(?:ghp|gho|ghu|ghs|github_pat)_[A-Za-z0-9_]{30,}/,
  /sk-(?:live|test)-[A-Za-z0-9]{20,}/,
];
const trackedTextFiles = trackedFiles.filter((file) => /\.(?:js|jsx|ts|tsx|json|ya?ml|md|html|css|sql|mjs|cjs|txt)$/i.test(file));
for (const file of trackedTextFiles) {
  const absolute = path.join(root, file);
  if (!fs.existsSync(absolute)) continue;
  const text = fs.readFileSync(absolute, 'utf8');
  if (credentialPatterns.some((pattern) => pattern.test(text))) failures.push(`Posible credencial con formato conocido en ${file}`);
}

if (failures.length) {
  console.error('Verificación de seguridad/reproducibilidad fallida:');
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}
console.log(`Repositorio verificado: ${trackedFiles.length} archivos Git, plantilla de entorno completa y sin archivos .env ni credenciales conocidas rastreadas.`);
