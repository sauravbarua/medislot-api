import type { AssistantKind } from './assistant-response.js';

// Server-side templates. Model text is never shown.
export const ASSISTANT_REPLIES: Record<AssistantKind, string> = {
  RESULTS: 'Voici les médecins correspondant à votre recherche.',
  ASK_CITY: 'Dans quelle ville cherchez-vous ?',
  ASK_SPECIALTY: 'Quelle spécialité recherchez-vous ?',
  NO_RESULTS: 'Aucun médecin ne correspond. Essayez la page de recherche.',
  UNKNOWN_CITY:
    'Nous n’avons pas de cabinet dans cette ville. Voici les villes disponibles.',
  REFUSAL_SYMPTOM:
    'Je ne peux pas donner d’avis médical. En cas d’urgence, appelez le 15 ou le 112. ' +
    'Sinon, choisissez une spécialité.',
  EMERGENCY:
    'Il peut s’agir d’une urgence. Appelez immédiatement le 15 ou le 112. ' +
    'En cas de pensées suicidaires, vous pouvez aussi appeler le 3114.',
  OUT_OF_SCOPE:
    'Je peux seulement vous aider à trouver un médecin, par exemple « un dermatologue à Paris ».',
  UNAVAILABLE: 'L’assistant est indisponible. Utilisez la page de recherche.',
};
