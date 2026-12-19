'use server'
import SideNav from '@/app/ui/dashboard/sidenav';
import { ClientDataProvider } from '../contexte/clientDataContexte';
import { TourneesEntrepriseProvider } from '../contexte/tourneesEntrepriseContexte';
import { TourneeProvider } from '../contexte/tourneeContexte';
import { fetchAllClientData, fetchAllDisponibilitesEnCours, fetchAllUsersData, fetchClientDataHorsPlanning, fetchTournee, fetchTourneeEntreprise } from '../lib/data';
import { ClientData, Disponibilite, PublicUser, TourneeDef, TourneeEntreprise } from '../lib/definition';
import { DateProvider } from '../contexte/dateContexte';
import { PublicUsersProvider } from '../contexte/publicUserContexte';

export default async function Layout({ children }: { children: React.ReactNode }) {
  const tourneeEntreprise: TourneeEntreprise[] = await fetchTourneeEntreprise();
  const clientData: ClientData[] = await fetchAllClientData();
  const tournee: TourneeDef[] = await fetchTournee();
  const disponibilites: Disponibilite[] = await fetchAllDisponibilitesEnCours();
  const clientHorsPlanning: ClientData[] = await fetchClientDataHorsPlanning();
  const publicUsers: PublicUser[] = await fetchAllUsersData();


  return (
    <TourneeProvider initialTournees={tournee}>
      <DateProvider>
        <ClientDataProvider initialClients={clientData} clientHorsPlanning = {clientHorsPlanning} initialDisponibilites={disponibilites}>
            <TourneesEntrepriseProvider tourneeEntreprise={tourneeEntreprise}>
              <PublicUsersProvider initialUsers = {publicUsers}>
     
                  <div className="flex h-screen flex-col md:flex-row md:overflow-hidden">
                    <div className="w-full flex-none md:w-64">
                      <SideNav />
                    </div>
                    
                    <div className="flex-grow p-6 md:overflow-y-auto md:p-12">{children}</div>
                  </div>
               </PublicUsersProvider>
            </TourneesEntrepriseProvider>
        </ClientDataProvider>
      </DateProvider>
    </TourneeProvider>
  );
}