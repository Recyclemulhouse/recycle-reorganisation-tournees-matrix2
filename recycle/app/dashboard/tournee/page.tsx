// Home.tsx

import Gestionnaire from '@/app/ui/dashboard/tournee/gestionnaire';
import { DateProvider } from '@/app/contexte/dateContexte';
import { fetchAllCollecteurs } from '@/app/lib/data';
import { Collecteur } from '@/app/lib/definition';

export default async function Page() {
  // Charger SEULEMENT les collecteurs - les données seront chargées dynamiquement
  const collecteurs: Collecteur[] = await fetchAllCollecteurs();

  return (
    <>
      <DateProvider>
        <Gestionnaire collecteurs={collecteurs} />
      </DateProvider>
    </>
  );
}
