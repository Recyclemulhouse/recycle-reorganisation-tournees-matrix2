'use client';

import { useState, useRef, useEffect } from 'react';
import { MagnifyingGlassIcon, XMarkIcon } from '@heroicons/react/24/outline';
import { ClientData, TourneeEntreprise } from '@/app/lib/definition';

interface RechercheClientProps {
    clients: ClientData[];
    tourneeEntreprises: TourneeEntreprise[];
    onClientSelect: (entrepriseId: string | null) => void;
}

export function RechercheClient({ clients, tourneeEntreprises, onClientSelect }: RechercheClientProps) {
    const [query, setQuery] = useState('');
    const [isOpen, setIsOpen] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);

    // Fermer le dropdown quand on clique ailleurs
    useEffect(() => {
        function handleClickOutside(e: MouseEvent) {
            if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
                setIsOpen(false);
            }
        }
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Garder seulement les clients qui existent dans les tournées de la semaine
    const clientsDansPlanning = clients.filter(c =>
        tourneeEntreprises.some(te => te.entreprise === c.entreprise)
    );

    // Filtrer par le texte saisi (commence par — insensible à la casse)
    const resultats = query.trim().length > 0
        ? clientsDansPlanning
            .filter(c => c.raison_sociale?.toLowerCase().startsWith(query.toLowerCase()))
            .slice(0, 10)
        : [];

    return (
        <div ref={containerRef} className="relative w-full max-w-md">
            {/* Barre de recherche */}
            <div className="flex items-center gap-2 rounded-xl border-2 border-green-300 bg-white px-3 py-2 shadow-sm focus-within:ring-2 focus-within:ring-green-400 focus-within:border-green-500 transition-all">
                <MagnifyingGlassIcon className="w-4 h-4 text-gray-400 shrink-0" />
                <input
                    type="text"
                    value={query}
                    onChange={e => { 
                        setQuery(e.target.value); 
                        setIsOpen(true);
                        onClientSelect(null); // Enlever le highlight si on tape
                    }}
                    onFocus={() => query.trim().length > 0 && setIsOpen(true)}
                    placeholder="Rechercher un client..."
                    className="flex-1 bg-transparent text-sm outline-none placeholder-gray-400"
                />
                {query.length > 0 && (
                    <button
                        onClick={() => { 
                            setQuery(''); 
                            setIsOpen(false); 
                            onClientSelect(null); 
                        }}
                        className="p-0.5 rounded-full hover:bg-gray-100 transition"
                    >
                        <XMarkIcon className="w-4 h-4 text-gray-400" />
                    </button>
                )}
            </div>

            {/* Résultats — juste les noms */}
            {isOpen && query.trim().length > 0 && (
                <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-lg z-50 max-h-72 overflow-y-auto">
                    {resultats.length === 0 ? (
                        <div className="px-4 py-6 text-center text-sm text-gray-400">
                            Aucun client trouvé
                        </div>
                    ) : (
                        resultats.map(client => (
                            <button
                                key={client.entreprise}
                                onClick={() => {
                                    onClientSelect(client.entreprise);
                                    setQuery(client.raison_sociale); // Garder le nom dans l'input
                                    setIsOpen(false);
                                }}
                                className="w-full text-left px-4 py-2.5 text-sm font-medium text-gray-800 hover:bg-green-50 hover:text-green-800 transition border-b border-gray-100 last:border-b-0 cursor-pointer"
                            >
                                {client.raison_sociale}
                            </button>
                        ))
                    )}
                </div>
            )}
        </div>
    );
}
