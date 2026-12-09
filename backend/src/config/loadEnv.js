const { resolve } = require('node:path');
const { existsSync, readFileSync } = require('node:fs');
const { spawnSync } = require('node:child_process');
const dotenv = require('dotenv');

function hasEnvValue(name) {
  return typeof process.env[name] === 'string' && process.env[name].trim() !== '';
}

const DPAPI_DECRYPT = [
  "$ErrorActionPreference = 'Stop'",
  'Add-Type -AssemblyName System.Security',
  '$cipherText = [IO.File]::ReadAllText($env:RUTEA_DPAPI_FILE)',
  '$cipher = [Convert]::FromBase64String($cipherText)',
  '$plain = [Security.Cryptography.ProtectedData]::Unprotect($cipher, $null, [Security.Cryptography.DataProtectionScope]::CurrentUser)',
  '[Console]::Out.Write([Convert]::ToBase64String($plain))',
].join('; ');

function decryptDpapi(filePath) {
  if (process.platform !== 'win32') {
    throw new Error('El archivo .env.dpapi solo se puede abrir en Windows con el usuario que lo cifró.');
  }
  const encodedCommand = Buffer.from(DPAPI_DECRYPT, 'utf16le').toString('base64');
  const result = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', encodedCommand], {
    encoding: 'utf8',
    windowsHide: true,
    maxBuffer: 2_000_000,
    env: { ...process.env, RUTEA_DPAPI_FILE: filePath },
  });
  if (result.error || result.status !== 0 || !result.stdout?.trim()) {
    throw new Error('No se pudo descifrar backend/env/.env.dpapi con el usuario actual de Windows.');
  }
  return Buffer.from(result.stdout.trim(), 'base64').toString('utf8');
}

function readEnvText(filePath, encrypted = false) {
  if (!existsSync(filePath)) return null;
  return encrypted ? decryptDpapi(filePath) : readFileSync(filePath, 'utf8');
}

function loadEnv() {
  const backendDir = resolve(__dirname, '../..');
  const sources = [
    { path: resolve(backendDir, '.env'), encrypted: false },
    { path: resolve(backendDir, 'env/.env.dpapi'), encrypted: true },
    { path: resolve(backendDir, 'env/.env'), encrypted: false },
    { path: resolve(backendDir, 'env/claves.env'), encrypted: false },
  ];
  const geminiKeys = [];

  for (let sourceIndex = 0; sourceIndex < sources.length; sourceIndex += 1) {
    const source = sources[sourceIndex];
    let text;
    try {
      text = readEnvText(source.path, source.encrypted);
    } catch (error) {
      if (source.encrypted) {
        const plaintextFallbackExists = sources.slice(sourceIndex + 1)
          .some((candidate) => !candidate.encrypted && existsSync(candidate.path));
        if (!plaintextFallbackExists) throw error;
        console.warn('No se pudo descifrar el archivo local; se continuarÃ¡ con las variables de entorno sin cifrar disponibles.');
        continue;
      }
      continue;
    }
    if (text == null) continue;

    const parsed = dotenv.parse(text);
    for (const [key, value] of Object.entries(parsed)) {
      if (key !== 'GEMINI_API_KEY' && !hasEnvValue(key)) process.env[key] = value;
    }
    // dotenv keeps only the last duplicate key, so collect Gemini key entries
    // separately while keeping their values strictly in memory.
    let pendingKey = null;
    for (const line of text.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const separator = trimmed.indexOf('=');
      if (separator < 0) continue;
      const name = trimmed.slice(0, separator).trim();
      const singleLine = dotenv.parse(line);
      if (name === 'GEMINI_API_KEY') {
        if (pendingKey) geminiKeys.push(pendingKey);
        pendingKey = singleLine.GEMINI_API_KEY ?? trimmed.slice(separator + 1).trim();
      } else if (name === 'GEMINI_MODEL' && pendingKey) {
        geminiKeys.push(pendingKey);
        pendingKey = null;
      }
    }
    if (pendingKey) geminiKeys.push(pendingKey);
    if (!hasEnvValue('GEMINI_API_KEY') && geminiKeys.length) process.env.GEMINI_API_KEY = geminiKeys[0];

    const slots = ['GEMINI_API_KEY_EXPLORER', 'GEMINI_API_KEY_EVENTS', 'GEMINI_API_KEY_PLANNER'];
    for (let index = 0; index < Math.min(geminiKeys.length, slots.length); index += 1) {
      if (!hasEnvValue(slots[index])) process.env[slots[index]] = geminiKeys[index];
    }

    const pairSlots = ['GEMINI_API_KEY_PAIR_1', 'GEMINI_API_KEY_PAIR_2', 'GEMINI_API_KEY_PAIR_3', 'GEMINI_API_KEY_PAIR_4'];
    for (let index = 0; index < Math.min(geminiKeys.length, pairSlots.length); index += 1) {
      if (!hasEnvValue(pairSlots[index])) process.env[pairSlots[index]] = geminiKeys[index];
    }
  }
}

module.exports = { loadEnv, decryptDpapi };
