import { normalizeText } from './normalize-text.js';

// Deliberately broad: a false alarm is better than a missed emergency.
const EMERGENCY_PATTERNS = [
  /\burgences?\b/,
  /\bdouleurs? (dans la|a la) poitrine\b/,
  /\bmal (dans la|a la) poitrine\b/,
  /\bdouleurs? thoraciques?\b/,
  /\bcrise cardiaque\b/,
  /\binfarctus\b/,
  /\bavc\b/,
  /\bne respire (plus|pas)\b/,
  /\b(du mal|difficultes?) a respirer\b/,
  /\betouffe/,
  /\binconsciente?\b/,
  /\bperte de connaissance\b/,
  /\bhemorragie\b/,
  /\bsaigne beaucoup\b/,
  /\bconvulsion/,
  /\boverdose\b/,
  /\bempoisonn/,
  /\bsuicid/,
  /\b(me tuer|en finir avec la vie|envie de mourir)\b/,
];

export function isEmergency(message: string): boolean {
  const text = normalizeText(message);
  return EMERGENCY_PATTERNS.some((pattern) => pattern.test(text));
}
