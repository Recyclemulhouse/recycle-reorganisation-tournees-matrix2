// Règles d'accès appliquées par middleware.ts

export const PAGES_GESTIONNAIRE = ['/redistribution', '/planning-redistribution', '/api-docs', '/test-badge'];

// Routes d'API accessibles sans session
const API_PUBLIQUES = ['/api/auth', '/api/cron'];

// Routes d'API accessibles à tout utilisateur connecté (collecteur compris).
// Toutes les autres sont réservées aux gestionnaires.
const API_TOUT_CONNECTE = ['/api/jours-feries', '/api/users', '/api/osrm'];

function correspond(chemin: string, prefixes: string[]): boolean {
  return prefixes.some((prefixe) => chemin === prefixe || chemin.startsWith(prefixe + '/'));
}

export function isRoutePubliqueApi(chemin: string): boolean {
  return correspond(chemin, API_PUBLIQUES);
}

export function isRouteGestionnaireApi(chemin: string): boolean {
  return !correspond(chemin, API_TOUT_CONNECTE);
}

