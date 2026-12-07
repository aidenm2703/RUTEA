import { playAchievement, prepareAchievementSound } from '../lib/sounds'

export const prepareSound = prepareAchievementSound
export function playSound(kind = 'badge', key = '') {
  return playAchievement(key || kind)
}
