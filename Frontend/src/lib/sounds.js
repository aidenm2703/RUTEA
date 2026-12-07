let context
const played = new Map()

export function prepareAchievementSound() {
  try {
    if (localStorage.getItem('rutea-sounds') === 'off') return
    context ??= new AudioContext()
    context.resume().catch(() => {})
  } catch { /* Audio is optional in unsupported or locked browsers. */ }
}

export function setAchievementSoundsEnabled(enabled) {
  try { localStorage.setItem('rutea-sounds', enabled ? 'on' : 'off') } catch { /* Storage may be unavailable. */ }
}

export async function playAchievement(key = '') {
  try {
    if (localStorage.getItem('rutea-sounds') === 'off') return
    if (key) {
      const previous = played.get(key)
      if (previous && Date.now() - previous < 1200) return
      played.set(key, Date.now())
      if (played.size > 80) played.delete(played.keys().next().value)
    }
    if (!context) context = new AudioContext()
    if (context.state !== 'running') await context.resume()
    if (context.state !== 'running') return
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const notes = key.startsWith('stamp:')
      ? (reduced ? [587.33, 783.99] : [392, 523.25, 659.25, 783.99])
      : (reduced ? [659.25, 880] : [523.25, 659.25, 783.99])
    const start = context.currentTime
    notes.forEach((frequency, index) => {
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      const at = start + index * 0.12
      oscillator.type = 'sine'
      oscillator.frequency.setValueAtTime(frequency, at)
      gain.gain.setValueAtTime(0.0001, at)
      gain.gain.exponentialRampToValueAtTime(0.055, at + 0.025)
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.2)
      oscillator.connect(gain).connect(context.destination)
      oscillator.start(at)
      oscillator.stop(at + 0.21)
    })
  } catch { /* Audio is optional: browsers may block it silently. */ }
}
