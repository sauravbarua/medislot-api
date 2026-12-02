import type { clinics } from '../schema/index.js';

// Fictional clinics. Fixed ids make the seed idempotent.
// Phone numbers use ranges reserved in France for fiction.
export const CLINICS: (typeof clinics.$inferInsert)[] = [
  {
    id: '00000000-0000-4000-8000-000000000001',
    name: 'Centre médical République',
    address: '12 rue de la Démonstration',
    postalCode: '75011',
    city: 'Paris',
    phone: '01 99 00 10 01',
  },
  {
    id: '00000000-0000-4000-8000-000000000002',
    name: 'Cabinet Montparnasse',
    address: '8 avenue de l’Exemple',
    postalCode: '75014',
    city: 'Paris',
    phone: '01 99 00 10 02',
  },
  {
    id: '00000000-0000-4000-8000-000000000003',
    name: 'Maison de santé Part-Dieu',
    address: '25 rue des Essais',
    postalCode: '69003',
    city: 'Lyon',
    phone: '04 65 71 10 03',
  },
  {
    id: '00000000-0000-4000-8000-000000000004',
    name: 'Centre médical Prado',
    address: '40 boulevard du Modèle',
    postalCode: '13008',
    city: 'Marseille',
    phone: '04 65 71 10 04',
  },
  {
    id: '00000000-0000-4000-8000-000000000005',
    name: 'Cabinet Capitole',
    address: '3 rue de la Maquette',
    postalCode: '31000',
    city: 'Toulouse',
    phone: '05 36 49 10 05',
  },
  {
    id: '00000000-0000-4000-8000-000000000006',
    name: 'Maison de santé Chartrons',
    address: '17 cours du Prototype',
    postalCode: '33000',
    city: 'Bordeaux',
    phone: '05 36 49 10 06',
  },
  {
    id: '00000000-0000-4000-8000-000000000007',
    name: 'Centre médical Wazemmes',
    address: '5 rue du Brouillon',
    postalCode: '59000',
    city: 'Lille',
    phone: '03 53 01 10 07',
  },
  {
    id: '00000000-0000-4000-8000-000000000008',
    name: 'Cabinet Graslin',
    address: '9 rue du Gabarit',
    postalCode: '44000',
    city: 'Nantes',
    phone: '02 61 91 10 08',
  },
];
