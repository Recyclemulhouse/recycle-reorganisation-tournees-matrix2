import React from "react";
import { useClientData } from "@/app/contexte/clientDataContexte";
import { useTourneesEntreprise } from "@/app/contexte/tourneesEntrepriseContexte";
import { ArchiveBoxIcon } from "@heroicons/react/24/outline";


interface DataSeauxCaParTourneeCollecteurProp {
  tournee_id : string,
}

const DataSeauxCaParTourneeCollecteur = ({ tournee_id } : DataSeauxCaParTourneeCollecteurProp) => {
  const { getTourneesEntrepriseByTourneeId } = useTourneesEntreprise();
  const { getClientById } = useClientData();

  // Filtrer uniquement les entreprises ouvertes pour le calcul des seaux
  const entreprisesOuvertes = getTourneesEntrepriseByTourneeId(tournee_id)
    .filter(tourneeEntreprise => tourneeEntreprise.is_entreprise_ouverte);
  
  const clients = entreprisesOuvertes
    .map(cli => getClientById(cli.entreprise))
    .filter((cli): cli is NonNullable<typeof cli> => cli !== undefined);
  const seaux5l = clients.map(cli => cli.nb_seaux_theorique_5l).reduce((acc, currentVal) => acc + currentVal, 0);
  const seaux22l = clients.map(cli => cli.nb_seaux_theorique_22l).reduce((acc, currentVal) => acc + currentVal, 0);
  const seaux120l = clients.map(cli => cli.nb_seaux_theorique_120l).reduce((acc, currentVal) => acc + currentVal, 0);
  return (
     (seaux5l > 0 || seaux22l > 0 || seaux120l > 0) ? <div className={`bg-green-800 text-white shadow-md rounded-b-md mb-4`}>
      
        <div className="flex items-center justify-center pb-2">

          <ArchiveBoxIcon className='w-5 h-5 flex-shrink-0 mr-3'/>
          <span>Bilan tournée</span>
        </div>
     
      <div className="flex justify-center gap-3 flex-nowrap mx-2 mb-4">
        { seaux5l > 0 && <div className= {`text-sm font-semibold flex-1 text-center rounded-full bg-white text-green-800`} >5L : {seaux5l}</div> }

        {seaux22l >0  && <div className= {`text-sm font-semibold flex-1 text-center rounded-full bg-white text-green-800`} >22L : {seaux22l}</div>}

        {seaux120l>0 &&  <div className= {`text-sm font-semibold flex-1 text-center rounded-full bg-white text-green-800`} >120L : {seaux120l}</div>}
      </div>
      
    </div>
    :
    <div className="pb-2"> </div>
  );
};




export default DataSeauxCaParTourneeCollecteur;
