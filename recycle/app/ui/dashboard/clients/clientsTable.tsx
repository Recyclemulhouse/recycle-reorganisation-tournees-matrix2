'use client';

import React, { useState, useEffect, useRef } from 'react';
import Card from '@/app/ui/dashboard/clients/card';
import Search from '@/app/ui/search';
import { ClientData, Disponibilite } from '@/app/lib/definition';
import { ClientDataProvider } from '@/app/contexte/clientDataContexte';
import NewClientStepperForm from './NewClientsStepperForm';
import { Parser } from 'json2csv'
import { Checkbox } from "@/components/ui/checkbox"
import { fetchClientsByTourneeEntrepriseDate } from '@/app/lib/actionsClients';

interface ClientTableProps {
  initialClients: ClientData[];
  initialDisponibilites: Disponibilite[];
}

const ClientTableInner = ({ clients }: { clients: ClientData[] }) => {
  const [filteredData, setFilteredData] = useState<ClientData[]>(clients);
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [exportDate, setExportDate] = useState('');
  const [isExportingByDate, setIsExportingByDate] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement>(null);

  const openEdit = () => {
    setIsModalOpen(true);
  };

  const closeEdit = () => {
    setIsModalOpen(false);
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setShowExportMenu(false);
        setShowDatePicker(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
  const base = showArchived ? clients : clients.filter((c) => !c.archived);
  const lower = searchTerm.toLowerCase();

  const filtered = lower
    ? base.filter((item) =>
        item.raison_sociale.toLowerCase().includes(lower) ||
        item.contact_principal.toLowerCase().includes(lower) ||
        item.email_principal.toLowerCase().includes(lower) ||
        item.tel_principal.toLowerCase().includes(lower) ||
        item.contact_facturation.toLowerCase().includes(lower) ||
        item.email_facturation.toLowerCase().includes(lower) ||
        item.info_facturation.toLowerCase().includes(lower) ||
        item.contact_site.toLowerCase().includes(lower) ||
        item.info_generale.toLowerCase().includes(lower),
      )
    : base;

  setFilteredData(filtered);
}, [searchTerm, clients, showArchived]);

  const downloadCSVByDate = async () => {
    if (!exportDate) return;
    setIsExportingByDate(true);
    try {
      const result = await fetchClientsByTourneeEntrepriseDate(exportDate);
      if (result.length === 0) {
        alert('Aucun client trouvé pour cette date.');
        return;
      }
      const json2csvParser = new Parser({ delimiter: ';' });
      const csv = json2csvParser.parse(result);
      const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `clients_tournee_${exportDate}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setShowExportMenu(false);
      setShowDatePicker(false);
    } finally {
      setIsExportingByDate(false);
    }
  };

  // Fonction pour télécharger les données sous forme de CSV
  const downloadCSV = () => {
    const json2csvParser = new Parser({ delimiter: ';' });  // Utiliser le point-virgule comme délimiteur
    const csv = json2csvParser.parse(filteredData);  // Convertir les données filtrées en CSV
  
    // Ajouter le BOM au début du fichier CSV
    const bom = '\uFEFF';  // Le BOM UTF-8 pour que Excel reconnaisse l'encodage correctement
    const csvWithBom = bom + csv;
  
    // Création d'un lien pour télécharger le fichier CSV
    const blob = new Blob([csvWithBom], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'clients.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="w-full">
        <div className="flex w-full items-center justify-between mb-4">
        <h1 className="text-3xl font-bold text-gray-800">
          Clients
        </h1>

          <button
            className="flex h-[48px] items-center gap-2 rounded-md bg-gray-200 px-4 py-2 text-gray-700 font-medium shadow-sm transition-all hover:border-orange-500 hover:bg-orange-100 hover:text-orange-800 hover:scale-105"
            onClick={openEdit}
          >
            <span className="text-lg">➕</span>
            <span className="hidden md:inline">Créer nouveau client</span>
            <span className="md:hidden">Nouveau</span>
          </button>

          <div className="relative" ref={exportMenuRef}>
            <div className="flex h-[48px] rounded-md border-2 border-blue-500 overflow-visible">
              <button
                className="flex items-center gap-2 bg-white px-4 py-2 text-blue-600 font-medium transition-all hover:bg-blue-100 hover:text-blue-800"
                onClick={downloadCSV}
              >
                <span className="text-lg">📥</span>
                <span className="hidden md:inline">Télécharger CSV</span>
                <span className="md:hidden">CSV</span>
              </button>
              <button
                className="flex items-center px-2 bg-white border-l-2 border-blue-500 text-blue-600 hover:bg-blue-100 hover:text-blue-800 transition-all"
                onClick={() => { setShowExportMenu(v => !v); setShowDatePicker(false); }}
                title="Plus d'options d'export"
              >
                <svg className={`w-4 h-4 transition-transform ${showExportMenu ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </button>
            </div>

            {showExportMenu && (
              <div className="absolute right-0 mt-1 w-64 bg-white border border-gray-200 rounded-md shadow-lg z-50">
                <button
                  className="w-full text-left px-4 py-3 text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                  onClick={() => { downloadCSV(); setShowExportMenu(false); }}
                >
                  <span>📋</span> Exporter les clients visibles
                </button>
                <div className="border-t border-gray-100" />
                <button
                  className="w-full text-left px-4 py-3 text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                  onClick={() => setShowDatePicker(v => !v)}
                >
                  <span>📅</span> Exporter par date de tournée
                </button>

                {showDatePicker && (
                  <div className="px-4 pb-3 pt-1 border-t border-gray-100">
                    <p className="text-xs text-gray-500 mb-2">Clients ayant une tournée entreprise ce jour :</p>
                    <input
                      type="date"
                      value={exportDate}
                      onChange={e => setExportDate(e.target.value)}
                      className="w-full border border-gray-300 rounded px-2 py-1 text-sm mb-2"
                    />
                    <div className="flex gap-2">
                      <button
                        className="flex-1 bg-blue-500 text-white text-sm rounded px-3 py-1.5 hover:bg-blue-600 disabled:opacity-50"
                        onClick={downloadCSVByDate}
                        disabled={!exportDate || isExportingByDate}
                      >
                        {isExportingByDate ? 'Export...' : 'Exporter'}
                      </button>
                      <button
                        className="flex-1 bg-gray-100 text-gray-700 text-sm rounded px-3 py-1.5 hover:bg-gray-200"
                        onClick={() => { setShowDatePicker(false); setShowExportMenu(false); }}
                      >
                        Annuler
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
      </div>
      
      <div className="flex items-center gap-3 mb-2">
        <Checkbox
          id="toggle-archived"
          checked={showArchived}
          onCheckedChange={(v) => setShowArchived(Boolean(v))}
        />
        <label htmlFor="toggle-archived" className="text-sm select-none">
          Afficher les clients archivés ({clients.filter(client => client.archived === true ).length})
        </label>
      </div>

      <Search placeholder="Trouver un client..." onSearch={setSearchTerm} />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 w-full mt-4">
        {filteredData.map((item: ClientData) => (
          <Card key={item.entreprise} client={item} />
        ))}
      </div>
       <NewClientStepperForm isOpen={isModalOpen} onClose={closeEdit} />
    </div>
  );
};

const ClientTable = ({ initialClients, initialDisponibilites }: ClientTableProps) => {
  return (
    <ClientDataProvider
      initialClients={initialClients}
      initialDisponibilites={initialDisponibilites}
      clientHorsPlanning={null}
    >
      <ClientTableInner clients={initialClients} />
    </ClientDataProvider>
  );
};

export default ClientTable;
