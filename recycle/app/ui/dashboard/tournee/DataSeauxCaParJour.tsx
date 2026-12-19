import React, { useState, useEffect } from "react";
import { useClientData } from "@/app/contexte/clientDataContexte";
import { useTourneesEntreprise } from "@/app/contexte/tourneesEntrepriseContexte";
import { ArchiveBoxIcon } from "@heroicons/react/24/outline";
import { TourneeEntreprise } from "@/app/lib/definition";

interface DataSeauxCaParJourProp {
  tabTourneeId: string[];
}

const DataSeauxCaParJour = ({ tabTourneeId }: DataSeauxCaParJourProp) => {
  const { getTourneesEntrepriseByTourneeId } = useTourneesEntreprise();
  const { getClientById } = useClientData();

  const [seaux5l, setSeaux5l] = useState(0);
  const [seaux22l, setSeaux22l] = useState(0);
  const [seaux120l, setSeaux120l] = useState(0);
  const [ca, setCa] = useState(0);

  useEffect(() => {
    let totalSeaux5l = 0;
    let totalSeaux22l = 0;
    let totalSeaux120l = 0;
    let totalCa = 0;

    tabTourneeId.forEach((tournee_id) => {
      const tourneesEntreprise: TourneeEntreprise[] = getTourneesEntrepriseByTourneeId(tournee_id);
      
      // Filtrer uniquement les entreprises ouvertes
      const entreprisesOuvertes = tourneesEntreprise.filter(tourneeEntreprise => tourneeEntreprise.is_entreprise_ouverte);
      
      entreprisesOuvertes.forEach((tourneeEntreprise) => {
        const client = getClientById(tourneeEntreprise.entreprise);

        // Vérifier que le client existe avant d'accéder à ses propriétés
        if (client) {
          totalSeaux5l += tourneeEntreprise.nb_seaux_effectif_5l > 0 
            ? tourneeEntreprise.nb_seaux_effectif_5l 
            : client.nb_seaux_theorique_5l;
            
          totalSeaux22l += tourneeEntreprise.nb_seaux_effectif_22l > 0 
            ? tourneeEntreprise.nb_seaux_effectif_22l 
            : client.nb_seaux_theorique_22l;
            
          totalSeaux120l += tourneeEntreprise.nb_seaux_effectif_120l > 0 
            ? tourneeEntreprise.nb_seaux_effectif_120l 
            : client.nb_seaux_theorique_120l;

          totalCa += Number(client.chiffre_affaire_theorique || 0);
        }
      });
    });

    setSeaux5l(totalSeaux5l);
    setSeaux22l(totalSeaux22l);
    setSeaux120l(totalSeaux120l);
    setCa(totalCa);
  }, [tabTourneeId, getTourneesEntrepriseByTourneeId, getClientById]);

  const tourneeExceptionnelle = false; // Assuming this is a flag you want to use for conditional styling

  return seaux5l > 0 || seaux22l > 0 || seaux120l > 0 || ca > 0 ? (
    <div className={`shadow-md rounded-t-lg mb-2 bg-gray-100 h-[110px]  pt-4`}>
      <div className="flex items-center justify-center pb-2">
        <ArchiveBoxIcon className="w-5 h-5 flex-shrink-0 mr-3 font-bold" />
        <span className="text-sm font-semibold">Bilan journée</span>
      </div>

      <div className="flex justify-center gap-3 flex-nowrap mx-2">
        {seaux5l > 0 && (
          <div
            className={`text-sm  flex-1 text-center rounded-full bg-white ${
              tourneeExceptionnelle ? "text-orange-800" : "text-black"
            }`}
          >
            5L: {seaux5l}
          </div>
        )}

        {seaux22l > 0 && (
          <div
            className={`text-sm  flex-1 text-center rounded-full bg-white ${
              tourneeExceptionnelle ? "text-orange-800" : "text-black"
            }`}
          >
            22L: {seaux22l}
          </div>
        )}

        {seaux120l > 0 && (
          <div
            className={`text-sm  flex-1 text-center rounded-full bg-white ${
              tourneeExceptionnelle ? "text-orange-800" : "text-black"
            }`}
          >
            120L: {seaux120l}
          </div>
        )}
      </div>

      <div className="text-sm font-semibold text-center p-2 ">CA: {ca} €</div>
    </div>
  ) : (
    <div className={`shadow-md rounded-t mb-2 bg-gray-100 h-[110px] pt-4`}>
      <div className="flex items-center justify-center pb-2">
        <ArchiveBoxIcon className="w-5 h-5 flex-shrink-0 mr-3 font-bold" />
        <span className="text-sm font-semibold">Bilan journée</span>
      </div>
      <div className=" text-center ">Pas de seaux à collecter</div>
    </div>
  );
};

export default DataSeauxCaParJour;
