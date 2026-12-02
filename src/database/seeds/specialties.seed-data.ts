import type { specialties } from '../schema/index.js';

export const SPECIALTIES: (typeof specialties.$inferInsert)[] = [
  {
    name: 'Médecin généraliste',
    slug: 'medecine-generale',
    description: 'Suivi médical courant et orientation.',
    synonyms: ['généraliste', 'médecin traitant', 'médecine générale'],
  },
  {
    name: 'Dermatologue',
    slug: 'dermatologie',
    description: 'Peau, cheveux et ongles.',
    synonyms: ['dermato', 'dermatologie'],
  },
  {
    name: 'Cardiologue',
    slug: 'cardiologie',
    description: 'Cœur et vaisseaux.',
    synonyms: ['cardio', 'cardiologie'],
  },
  {
    name: 'Pédiatre',
    slug: 'pediatrie',
    description: 'Santé de l’enfant.',
    synonyms: ['pédiatrie', 'médecin pour enfants'],
  },
  {
    name: 'Gynécologue',
    slug: 'gynecologie',
    description: 'Santé gynécologique.',
    synonyms: ['gynéco', 'gynécologie'],
  },
  {
    name: 'Ophtalmologue',
    slug: 'ophtalmologie',
    description: 'Yeux et vision.',
    synonyms: ['ophtalmo', 'ophtalmologie', 'médecin des yeux'],
  },
  {
    name: 'ORL',
    slug: 'orl',
    description: 'Oreilles, nez et gorge.',
    synonyms: ['oto-rhino-laryngologiste', 'oto-rhino'],
  },
  {
    name: 'Psychiatre',
    slug: 'psychiatrie',
    description: 'Santé mentale.',
    synonyms: ['psychiatrie'],
  },
  {
    name: 'Rhumatologue',
    slug: 'rhumatologie',
    description: 'Articulations, os et muscles.',
    synonyms: ['rhumato', 'rhumatologie'],
  },
  {
    name: 'Gastro-entérologue',
    slug: 'gastro-enterologie',
    description: 'Appareil digestif.',
    synonyms: ['gastro', 'gastro-entérologie'],
  },
  {
    name: 'Neurologue',
    slug: 'neurologie',
    description: 'Système nerveux.',
    synonyms: ['neuro', 'neurologie'],
  },
  {
    name: 'Endocrinologue',
    slug: 'endocrinologie',
    description: 'Hormones et métabolisme.',
    synonyms: ['endocrino', 'endocrinologie'],
  },
];
