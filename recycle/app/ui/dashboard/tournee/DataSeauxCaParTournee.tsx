import React from "react";
import { useClientData } from "@/app/contexte/clientDataContexte";
import { useTourneesEntreprise } from "@/app/contexte/tourneesEntrepriseContexte";
import { useWidthScreen } from "@/app/contexte/widthScreenContexte";
import { ArchiveBoxIcon } from "@heroicons/react/24/outline";

interface DataSeauxCaParTourneeProp {
  tournee_id: string;
  tournee_exceptionnelle : Boolean
  nbTournee : number;
}

const DataSeauxCaParTournee = ({ tournee_id, tournee_exceptionnelle, nbTournee } : DataSeauxCaParTourneeProp) => {
  const { getTourneesEntrepriseByTourneeId } = useTourneesEntreprise();
  const { getClientById } = useClientData();
  const { isWideScreen } = useWidthScreen()

  // Filtrer uniquement les entreprises ouvertes pour le calcul des seaux
  const entreprisesOuvertes = getTourneesEntrepriseByTourneeId(tournee_id)
    .filter(tourneeEntreprise => tourneeEntreprise.is_entreprise_ouverte);
  
  const clients = entreprisesOuvertes.map(cli => getClientById(cli.entreprise)).filter(client => client !== undefined);
  const seaux5l = clients.map(cli => cli?.nb_seaux_theorique_5l || 0).reduce((acc, currentVal) => acc + currentVal, 0);
  const seaux22l = clients.map(cli => cli?.nb_seaux_theorique_22l || 0).reduce((acc, currentVal) => acc + currentVal, 0);
  const seaux120l = clients.map(cli => cli?.nb_seaux_theorique_120l || 0).reduce((acc, currentVal) => acc + currentVal, 0);
  const ca = clients.map(cli => Number(cli?.chiffre_affaire_theorique || 0)).reduce((acc, currentVal) => acc + currentVal, 0);
  return (
    isWideScreen ?
     (seaux5l > 0 || seaux22l > 0 || seaux120l > 0 || ca > 0) ? <div className={`${tournee_exceptionnelle === true ? 'bg-orange-800' : 'bg-green-800'} absolute bottom-0 max-h-[88px] w-full text-white shadow-md rounded-b-md mb-2`}>
      
        <div className="flex items-center justify-center pb-2">

          <ArchiveBoxIcon className='w-5 h-5 flex-shrink-0 mr-3'/>
          <span>Bilan tournée {nbTournee}</span>
        </div>
     
      <div className="flex justify-center gap-3 flex-nowrap mx-2">
      { seaux5l > 0 && <div className= {`text-sm font-semibold flex-1 text-center rounded-full bg-white ${tournee_exceptionnelle === true ? 'text-orange-800' : 'text-green-800'}`} >5L : {seaux5l}</div> }

       {seaux22l >0  && <div className= {`text-sm font-semibold flex-1 text-center rounded-full bg-white ${tournee_exceptionnelle === true ? 'text-orange-800' : 'text-green-800'}`} >22L : {seaux22l}</div>}

       {seaux120l>0 &&  <div className= {`text-sm font-semibold flex-1 text-center rounded-full bg-white ${tournee_exceptionnelle === true ? 'text-orange-800' : 'text-green-800'}`} >120L : {seaux120l}</div>}
      </div>

          <div className="text-sm font-semibold text-center p-2">CA : {ca} €</div>
      
    </div>
    :
    <div className="pb-2"> </div>
    :
    null
  );
};




export default DataSeauxCaParTournee;
