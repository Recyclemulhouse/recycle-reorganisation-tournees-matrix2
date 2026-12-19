import { isRouteGestionnaireApi, isRoutePubliqueApi } from '@/lib/routesProtegees';

describe('règles d\'accès aux API', () => {
  it('laisse passer l\'authentification et le cron sans session', () => {
    expect(isRoutePubliqueApi('/api/auth/session')).toBe(true);
    expect(isRoutePubliqueApi('/api/auth/callback/credentials')).toBe(true);
    expect(isRoutePubliqueApi('/api/cron')).toBe(true);
  });

  it('exige une session pour les routes de redistribution', () => {
    expect(isRoutePubliqueApi('/api/redistribution/proposer')).toBe(false);
    expect(isRoutePubliqueApi('/api/planning-redistribution/vehicules')).toBe(false);
    expect(isRoutePubliqueApi('/api/cronjob')).toBe(false);
    expect(isRoutePubliqueApi('/api/authx')).toBe(false);
  });

  it('réserve la redistribution aux gestionnaires', () => {
    expect(isRouteGestionnaireApi('/api/redistribution/valider')).toBe(true);
    expect(isRouteGestionnaireApi('/api/planning-redistribution/assigner-vehicule')).toBe(true);
    expect(isRouteGestionnaireApi('/api/swagger')).toBe(true);
  });

  it('laisse les jours fériés et les utilisateurs à tout utilisateur connecté', () => {
    expect(isRouteGestionnaireApi('/api/jours-feries')).toBe(false);
    expect(isRouteGestionnaireApi('/api/osrm/route/v1/driving/7.3,47.7;7.4,47.8')).toBe(false);
    expect(isRouteGestionnaireApi('/api/users')).toBe(false);
  });
});
