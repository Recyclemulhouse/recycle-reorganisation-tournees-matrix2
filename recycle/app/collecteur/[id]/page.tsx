import { fetchAllDisponibilitesEnCours, fetchTourneeByCollecteur, fetchTourneeEntrepriseByCollecteur, fetchClientDataByCollecteur, fetchAllCollecteurs } from '@/app/lib/data';
import { ClientData, Disponibilite, TourneeDef, TourneeEntreprise, Collecteur } from '@/app/lib/definition';
import PlanningCollecteur from '@/app/ui/collecteur/planningcollecteur';
import CollecteurHeader from '@/app/ui/collecteur/CollecteurHeader';
import { TourneeProvider } from '@/app/contexte/tourneeContexte';
import { ClientDataProvider } from '@/app/contexte/clientDataContexte';
import { DateProvider } from '@/app/contexte/dateContexte';
import { TourneesEntrepriseProvider } from '@/app/contexte/tourneesEntrepriseContexte';
import { auth } from '@/auth';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeftIcon } from '@heroicons/react/24/outline';

interface CollecteurPageProps {
  params: {
    id: string;
  };
}

export default async function CollecteurPageDynamique({ params }: CollecteurPageProps) {
  const { id: collecteurId } = params;

  // Vérification de l'authentification et récupération de la session
  const session = await auth();

  if (!session?.user) {
    redirect('/login');
  }

  // Les gestionnaires peuvent accéder à n'importe quelle vue de collecteur
  // Les collecteurs ne peuvent accéder qu'à leur propre vue
  if (session.user.role === 'collecteur') {
    if (session.user.collecteur_id !== collecteurId) {
      redirect('/not-allowed');
    }
  }

  // Fetch directement les données du collecteur spécifié
  const tourneeEntreprise: TourneeEntreprise[] = await fetchTourneeEntrepriseByCollecteur(collecteurId);
  const clientData: ClientData[] = await fetchClientDataByCollecteur(collecteurId);
  const disponibilites: Disponibilite[] = await fetchAllDisponibilitesEnCours();
  const tournee: TourneeDef[] = await fetchTourneeByCollecteur(collecteurId);

  // Récupérer la liste des collecteurs pour le sélecteur (uniquement pour les gestionnaires)
  const collecteurs: Collecteur[] = session.user.role === 'gestionnaire'
    ? await fetchAllCollecteurs()
    : [];

  return (
    <div className="min-h-screen bg-gray-50">
      <CollecteurHeader
        collecteurs={collecteurs}
        collecteurActuelId={collecteurId}
      />

      {/* Bouton de retour vers le dashboard */}
      {session.user.role === 'gestionnaire' && (
        <div className="container mx-auto px-4 pt-4">
          <Link
            href="/dashboard"
            className="inline-flex items-center space-x-2 text-sm font-bold text-white bg-green-800 hover:bg-green-900 transition-colors duration-200 px-4 py-2 rounded-full uppercase tracking-wide"
            aria-label="Retour au tableau de bord"
          >
            <ArrowLeftIcon className="w-4 h-4" />
            <span>Retour</span>
          </Link>
        </div>
      )}

      <div className="container mx-auto px-4 py-2">
        <DateProvider>
          <TourneeProvider initialTournees={tournee}>
            <ClientDataProvider initialClients={clientData} initialDisponibilites={disponibilites}>
              <TourneesEntrepriseProvider tourneeEntreprise={tourneeEntreprise}>
                <PlanningCollecteur />
              </TourneesEntrepriseProvider>
            </ClientDataProvider>
          </TourneeProvider>
        </DateProvider>
      </div>
    </div>
  );
}
