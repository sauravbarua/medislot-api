import { describe, expect, it } from 'vitest';
import { isEmergency } from './emergency-check.js';

describe('isEmergency', () => {
  it.each([
    'J’ai une douleur dans la poitrine',
    'Mon père ne respire plus',
    'DIFFICULTÉ À RESPIRER',
    'je pense au suicide',
    'je veux en finir avec la vie',
    'on dirait un AVC',
    'il est inconscient',
  ])('detects %s', (message) => {
    expect(isEmergency(message)).toBe(true);
  });

  it.each([
    'un dermatologue à Paris',
    'rendez-vous avec un cardiologue',
    'j’ai des boutons',
  ])('ignores %s', (message) => {
    expect(isEmergency(message)).toBe(false);
  });
});
