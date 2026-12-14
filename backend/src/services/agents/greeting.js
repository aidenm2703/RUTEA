// Saludo de cada agente: cálido, con la hora del día y el nombre de pila.
// Solo menciona recuerdos si la persona activó la memoria y aceptó guardar esos datos.

const { PROFILES, greetingFor } = require('./profiles');
const { isSensitiveMemory } = require('./memoryService');

function firstNameOf(displayName) {
  const first = String(displayName ?? '').trim().split(/\s+/)[0] ?? '';
  return /^[\p{L}][\p{L}' -]{0,29}$/u.test(first) ? first : null;
}

function memoryLine(ctx) {
  if (!ctx.memoryEnabled) return null;
  const usable = ctx.memories
    .filter((m) => m.value && String(m.value).length <= 60 && !isSensitiveMemory(m.key, m.value))
    .slice(0, 3);
  const interest = usable.find((m) => m.kind === 'interest');
  if (interest) return `Recuerdo que te interesan ${interest.value}.`;
  const preference = usable.find((m) => m.kind === 'preference');
  if (preference) return `Recuerdo que prefieres ${preference.value}.`;
  if (ctx.lastVisitName) return `La última vez estuviste en ${ctx.lastVisitName}.`;
  return null;
}

/** Devuelve el saludo y, si corresponde, un recuerdo. Nunca lanza por datos faltantes. */
function buildGreeting(agentId, ctx) {
  const profile = PROFILES[agentId];
  if (!profile) return null;
  return {
    agentId,
    nombre: profile.nombre,
    funcion: profile.funcion,
    chat: profile.chat,
    saludo: greetingFor(agentId, { firstName: firstNameOf(ctx.displayName), hour: ctx.clock.hour }),
    recuerdo: memoryLine(ctx),
    memoriaActiva: ctx.memoryEnabled,
  };
}

module.exports = { buildGreeting, firstNameOf };
