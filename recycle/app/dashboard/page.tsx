'use client';

import { useClientData } from "../contexte/clientDataContexte";
import { useTourneesEntreprise } from "../contexte/tourneesEntrepriseContexte";
import { useEffect, useRef, useState } from "react";
import { subMonths, format, addMonths } from 'date-fns';
import { UserCircleIcon, AtSymbolIcon, PhoneIcon, InformationCircleIcon, BuildingStorefrontIcon } from '@heroicons/react/24/outline';
import Tooltip from "../ui/dashboard/tooltip";
import Search from "../ui/search";
import { ClientData } from "../lib/definition";
import { useRequireAuth } from "../lib/hooks/useAuth";

export default function Page() {
  const { isAuthorized, isLoading, user } = useRequireAuth('gestionnaire');
  const { clients } = useClientData();
  const { getTourneeEntrepriseDuWeek } = useTourneesEntreprise();

  const today = new Date();
  const oneMonthAgo = subMonths(today, 1);

  const [selectedClient, setSelectedClient] = useState(clients.length > 0 ? clients[0].entreprise : "");
  const [filteredData, setFilteredData] = useState<ClientData[]>(clients);  
  const [startDate, setStartDate] = useState(format(oneMonthAgo, 'yyyy-MM-dd'));
  const [endDate, setEndDate] = useState(format(today, 'yyyy-MM-dd'));
   const [searchTerm, setSearchTerm] = useState('');
  const [seauxSums, setSeauxSums] = useState({
    seaux5L: 0,
    seaux22L: 0,
    seaux120L: 0,
    nbTournees: 0,
    nbTourneesTheoriques: 0, // 👈 Ajout du nombre de tournées théoriques
    moyenneSeauxTournees: 0,
    prixEstime: 0,
  });

  const suggestionsRef = useRef<HTMLUListElement>(null);
  /* ---------- filtre dès qu’on tape ---------- */
  useEffect(() => {
    if (searchTerm.trim().length === 0) {
      setFilteredData([]);
      return;
    }
    const term = searchTerm.toLowerCase();
    setFilteredData(
      clients.filter(c =>
        c.raison_sociale.toLowerCase().includes(term)              // ⟵ filtrage uniquement sur raison_sociale
      )
    );
  }, [searchTerm, clients]);

  /* ---------- referme la liste si on clique ailleurs ---------- */
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        suggestionsRef.current &&
        !suggestionsRef.current.contains(e.target as Node)
      ) {
        setFilteredData([]);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);



  const handleCalculate = () => {
    if (!selectedClient) {
      alert("Veuillez sélectionner un client avant de lancer le calcul.");
      return;
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    const weekDays = [];
    for (let d = start; d <= end; d.setDate(d.getDate() + 1)) {
      weekDays.push(new Date(d));
    }

    const selectedClientData = clients.find((client) => client.entreprise === selectedClient);
    const tourneesEntreprise = getTourneeEntrepriseDuWeek(weekDays);
    let seaux5L = 0;
    let seaux22L = 0;
    let seaux120L = 0;
    let nbTournees = 0;
    let nbTourneesTheoriques = 0; // 👈 Compteur pour les tournées théoriques

    // 👈 Calcul des tournées théoriques basé sur les tournées planifiées dans la période
    tourneesEntreprise.forEach((tourneeEntreprise) => {
      if (tourneeEntreprise.entreprise === selectedClient) {
        nbTourneesTheoriques += 1;
      }
    });

    tourneesEntreprise.forEach((tourneeEntreprise) => {
      if (tourneeEntreprise.entreprise === selectedClient && tourneeEntreprise.is_entreprise_ouverte) {
        nbTournees += 1;
        seaux5L += tourneeEntreprise.nb_seaux_effectif_5l && tourneeEntreprise.nb_seaux_effectif_5l > 0
          ? tourneeEntreprise.nb_seaux_effectif_5l  // ⟵ si l'entreprise a renseigné ses seaux
          : selectedClientData!.nb_seaux_theorique_5l; // ⟵ sinon on prend le nombre théorique
        seaux22L += tourneeEntreprise.nb_seaux_effectif_22l && tourneeEntreprise.nb_seaux_effectif_22l > 0
          ? tourneeEntreprise.nb_seaux_effectif_22l  // ⟵ si l'entreprise a renseigné ses seaux
          : selectedClientData!.nb_seaux_theorique_22l;
        seaux120L += tourneeEntreprise.nb_seaux_effectif_120l && tourneeEntreprise.nb_seaux_effectif_120l > 0
          ? tourneeEntreprise.nb_seaux_effectif_120l
          : selectedClientData!.nb_seaux_theorique_120l;
      }
    });

    // 👈 Nouveau calcul de la moyenne : Nb de seaux collectés / nb tournée théorique
    const moyenneSeauxTournees = nbTourneesTheoriques > 0 ? (seaux5L + seaux22L + seaux120L) / nbTourneesTheoriques : 0;
    const prixEstime = nbTourneesTheoriques > 0 ? 35 + Math.max(0, moyenneSeauxTournees - 1) * 12 : 0;

    setSeauxSums({ seaux5L, seaux22L, seaux120L, nbTournees, nbTourneesTheoriques, moyenneSeauxTournees, prixEstime });
  };

  useEffect(() => {
    if (startDate) {
      const start = new Date(startDate);
      const end = addMonths(start, 1);
      setEndDate(format(end, 'yyyy-MM-dd'));
    }
  }, [startDate]);



  const selectedClientData = clients.find((client) => client.entreprise === selectedClient);

  // Vérification de l'autorisation
  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-green-800"></div>
      </div>
    );
  }

  if (!isAuthorized) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen">
        <h1 className="text-2xl font-bold text-red-600 mb-4">Accès refusé</h1>
        <p className="text-gray-600 mb-2">Le dashboard est réservé aux gestionnaires.</p>
        <p className="text-sm text-gray-500">
          Votre rôle: {user?.role || 'Non défini'}
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col sm:flex-row sm:gap-6 items-start justify-center bg-gray-50 p-4">
      <div className="bg-white p-8 rounded-lg shadow-lg w-full sm:max-w-lg">
        {/* Formulaire de sélection et affichage des résultats */}
        <form className="space-y-6" onSubmit={(e) => { e.preventDefault(); handleCalculate(); }}>
          {/* -------- champ Search + suggestions -------- */}
          <div className="relative">                         {/* ⟵ conteneur position relative */}
            <Search
              placeholder="Trouver un client..."
              onSearch={setSearchTerm}                    
            />

            {/* suggestions */}
            {filteredData.length > 0 && (
              <ul
                ref={suggestionsRef}
                className="absolute left-0 right-0 z-10 mt-1 max-h-60 overflow-y-auto bg-white border border-gray-300 rounded-md shadow-lg"
              >
                {filteredData.slice(0, 10).map((c) => (
                  <li
                    key={c.entreprise}
                    className="px-3 py-2 cursor-pointer hover:bg-gray-100"
                    onClick={() => {
                      setSelectedClient(c.entreprise);      // ⟵ rempli le select
                      setSearchTerm(c.raison_sociale);      // ⟵ remplit l’input
                      setFilteredData([]);                  // ⟵ ferme la liste
                    }}
                  >
                    {c.raison_sociale}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* -------- select (optionnel / fallback) -------- */}
          <label htmlFor="client" className="block text-sm font-medium text-gray-700 mt-4">
            Sélectionnez un client
          </label>
          <select
            id="client"
            name="client"
            value={selectedClient}
            onChange={(e) => setSelectedClient(e.target.value)}
            className="mt-1 block w-full bg-gray-100 border border-gray-300 rounded-md shadow-sm focus:ring-green-500 focus:border-green-500 transition"
          >
            {clients.map((c) => (
              <option key={c.entreprise} value={c.entreprise}>
                {c.raison_sociale}
              </option>
            ))}
          </select>

          <div>
            <label htmlFor="start-date" className="block text-sm font-medium text-gray-700">
              Date de début
            </label>
            <input 
              type="date" 
              id="start-date" 
              name="start-date" 
              className="mt-1 block w-full bg-gray-100 border border-gray-300 rounded-md shadow-sm focus:ring-green-500 focus:border-green-500 transition"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>

          <div>
            <label htmlFor="end-date" className="block text-sm font-medium text-gray-700">
              Date de fin
            </label>
            <input 
              type="date" 
              id="end-date" 
              name="end-date" 
              className="mt-1 block w-full bg-gray-100 border border-gray-300 rounded-md shadow-sm focus:ring-green-500 focus:border-green-500 transition"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>

          <button type="submit" className="w-full bg-green-800 text-white py-2 rounded-md shadow-md hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-green-500 transition">
            Calculer
          </button>
        </form>
        <div className="mt-6 text-gray-700 space-y-2">
          <p><span className="font-semibold">Total de seaux de 5L :</span> {seauxSums.seaux5L}</p>
          <p><span className="font-semibold">Total de seaux de 22L :</span> {seauxSums.seaux22L}</p>
          <p><span className="font-semibold">Total de seaux de 120L :</span> {seauxSums.seaux120L}</p>
          <p><span className="font-semibold">Nombre de tournées :</span> {seauxSums.nbTournees}</p>
          <p><span className="font-semibold">Nombre de tournées théoriques :</span> {seauxSums.nbTourneesTheoriques}</p>
          <p><span className="font-semibold">Moyenne seaux/tournée :</span> {seauxSums.moyenneSeauxTournees.toFixed(2)}</p>
          <p className="text-green-700 text-lg font-bold"><span>Prix estimé :</span> {seauxSums.prixEstime.toFixed(2)} €</p>
        </div>
   
      </div>

      {/* Bloc Facturation */}
      {selectedClientData && (
        <div className="bg-white p-8 rounded-lg shadow-lg w-full sm:max-w-lg">
          <h2 className='text-center font-bold p-2 bg-gray-200 rounded-md'>Facturation</h2>
          <div className='p-2'>
            <Tooltip text='Contact facturation'>
              <p className='flex'><UserCircleIcon className='w-5 text-green-800 mr-3'/>{selectedClientData.contact_facturation || "Non renseigné"}</p>
            </Tooltip>
            <Tooltip text='Tel facturation'>
              <p className='flex'><PhoneIcon className='w-5 text-green-800 mr-3'/>{selectedClientData.tel_facturation || "Non renseigné"}</p>
            </Tooltip>
            <Tooltip text='Email facturation'>
              <p className='flex'><AtSymbolIcon className='w-5 text-green-800 mr-3'/><a href={`mailto:${selectedClientData.email_facturation}`}>{selectedClientData.email_facturation || "Non renseigné"}</a></p>
            </Tooltip>
            <Tooltip text='Adresse facturation'>
              <p className='flex'><BuildingStorefrontIcon className='w-5 text-green-800 mr-3'/>{selectedClientData.adresse_facturation || "Non renseigné"}</p>
            </Tooltip>
            <Tooltip text='Infos facturation'>
              <p className='flex'><InformationCircleIcon className='w-5 text-green-800 mr-3'/>{selectedClientData.info_facturation || "Non renseigné"}</p>
            </Tooltip>
          </div>
        </div>
      )}
    </div>
  );
}
