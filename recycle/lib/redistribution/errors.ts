// lib/redistribution/errors.ts

// ─── Classes d'erreurs ────────────────────────────────────────────────────────

export class RedistributionError extends Error {
  code: string;
  userMessage: string;

  constructor(code: string, userMessage: string, technicalMessage?: string) {
    super(technicalMessage || userMessage);
    this.code = code;
    this.userMessage = userMessage;
    this.name = "RedistributionError";
  }
}

export class OsrmUnavailableError extends RedistributionError {
  constructor() {
    super(
      "OSRM_UNAVAILABLE",
      "Les distances routières sont temporairement indisponibles. Réessayez dans quelques instants."
    );
    this.name = "OsrmUnavailableError";
  }
}

export class VroomNoSolutionError extends RedistributionError {
  constructor() {
    super(
      "VROOM_NO_SOLUTION",
      "Aucune tournée réalisable n'a pu être générée sur ce créneau. Essayez avec un horizon J+2 ou un périmètre différent."
    );
    this.name = "VroomNoSolutionError";
  }
}

export class VroomUnavailableError extends RedistributionError {
  constructor() {
    super(
      "VROOM_UNAVAILABLE",
      "Le service d'optimisation est temporairement indisponible. Réessayez dans quelques instants."
    );
    this.name = "VroomUnavailableError";
  }
}

export class NoVehicleAvailableError extends RedistributionError {
  constructor() {
    super(
      "NO_VEHICLE_AVAILABLE",
      "Aucun véhicule n'est disponible sur ce créneau. Vérifiez les disponibilités avant de relancer."
    );
    this.name = "NoVehicleAvailableError";
  }
}

export class PeIrrealisableError extends RedistributionError {
  constructor() {
    super(
      "PE_IRREALISABLE",
      "La tournée proposée comporte trop d'arrêts à risque. Une intervention manuelle est nécessaire."
    );
    this.name = "PeIrrealisableError";
  }
}

export class FaisabiliteError extends RedistributionError {
  constructor(detail?: string) {
    super(
      "FAISABILITE_ERROR",
      "La vérification de faisabilité a échoué.",
      detail
    );
    this.name = "FaisabiliteError";
  }
}

export class DataLoadError extends Error {
  code = 'DATA_LOAD_ERROR';
  constructor(message = 'Impossible de charger les données') {
    super(message);
  }
}

// ─── Handler centralisé ───────────────────────────────────────────────────────

interface ErrorResponse {
  ok: false;
  code: string;
  message: string;
}

/**
 * Transforme n'importe quelle erreur en réponse API propre.
 * À utiliser dans chaque route API du module redistribution.
 *
 * @example
 * try {
 *   // logique métier
 * } catch (error) {
 *   return Response.json(handleRedistributionError(error), { status: getStatusCode(error) });
 * }
 */
export function handleRedistributionError(error: unknown): ErrorResponse {
  // Log technique côté serveur
  console.error("[Redistribution]", error);

  // Erreur métier connue
  if (error instanceof RedistributionError) {
    return {
      ok: false,
      code: error.code,
      message: error.userMessage,
    };
  }

  // Erreur réseau (fetch failed)
  if (error instanceof TypeError && error.message.includes("fetch")) {
    return {
      ok: false,
      code: "NETWORK_ERROR",
      message: "Une erreur réseau est survenue. Vérifiez votre connexion et réessayez.",
    };
  }

  if (error instanceof DataLoadError) {
    return { ok: false, code: error.code, message: error.message };
  }

  // Erreur inattendue
  return {
    ok: false,
    code: "UNKNOWN_ERROR",
    message: "Une erreur inattendue est survenue. Veuillez réessayer ou contacter le support.",
  };
}

/**
 * Retourne le code HTTP approprié selon le type d'erreur.
 */
export function getStatusCode(error: unknown): number {
  if (error instanceof NoVehicleAvailableError) return 422;
  if (error instanceof VroomNoSolutionError)    return 422;
  if (error instanceof PeIrrealisableError)     return 422;
  if (error instanceof OsrmUnavailableError)    return 503;
  if (error instanceof VroomUnavailableError)   return 503;
  if (error instanceof FaisabiliteError)        return 400;
  if (error instanceof RedistributionError)     return 400;
  return 500;
}
