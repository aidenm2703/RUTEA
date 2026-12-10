let audioContext

export function prepareSound() {
  if (localStorage.getItem('rutea-sounds') === 'off') return
  try {
    audioContext ??= new AudioContext()
    audioContext.resume().catch(() => {})
  } catch {
    // Ignore unavailable audio in browsers that block playback.
  }
}

export function playSound(kind) {
  if (localStorage.getItem('rutea-sounds') === 'off' || audioContext?.state !== 'running') return
  const notes = kind === 'badge' ? [523.25, 659.25, 783.99, 1046.5] : [440, 587.33, 659.25]
  const now = audioContext.currentTime
  notes.forEach((frequency, index) => {
    const start = now + index * 0.095
    const oscillator = audioContext.createOscillator()
    const gain = audioContext.createGain()
    oscillator.frequency.value = frequency
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(0.075, start + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.21)
    oscillator.connect(gain).connect(audioContext.destination)
    oscillator.start(start)
    oscillator.stop(start + 0.22)
  })
}
