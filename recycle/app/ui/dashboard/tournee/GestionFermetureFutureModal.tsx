'use client'
/**
 * MODAL DE GESTION DES FERMETURES AU-DELÀ DE +6 MOIS
 *
 * Permet de fermer/ouvrir des tournéesEntreprise au-delà de la fenêtre temporelle
 * principale (+6 mois) sans impacter les performances du planning principal.
 *
 * Les données sont chargées uniquement à la demande (pas dans le contexte).
 */

import { useState, useEffect, useCallback } from 'react';
import { updateEntrepriseIsOpen } from '@/app/lib/actionsTournees';
import toast from 'react-hot-toast';

interface TourneeEntrepriseFuture {
    entreprise: string;
    raison_sociale: string;
    tournee_id: string;
    date: Date;
    is_entreprise_ouverte: boolean;
    tournee_index: number;
    collecteur_id: string;
}

interface GestionFermetureFutureModalProps {
    isOpen: boolean;
    onClose: () => void;
    collecteurId: string;
    collecteurNom: string;
}

export default function GestionFermetureFutureModal({
    isOpen,
    onClose,
    collecteurId,
    collecteurNom
}: GestionFermetureFutureModalProps) {
    const [loading, setLoading] = useState(false);
    const [tournees, setTournees] = useState<TourneeEntrepriseFuture[]>([]);
    const [moisSelectionne, setMoisSelectionne] = useState<string>('');
    const [moisDisponibles, setMoisDisponibles] = useState<string[]>([]);

    const chargerMoisDisponibles = async () => {
        setLoading(true);
        try {
            // Calculer les mois de M+6 à M+12
            const mois: string[] = [];
            const aujourdhui = new Date();

            for (let i = 6; i <= 12; i++) {
                const date = new Date();
                date.setMonth(aujourdhui.getMonth() + i);
                const moisAnnee = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
                mois.push(moisAnnee);
            }

            setMoisDisponibles(mois);
            if (mois.length > 0) {
                setMoisSelectionne(mois[0]);
            }
        } catch (error) {
            console.error('Erreur lors du chargement des mois:', error);
            toast.error('Erreur lors du chargement des mois disponibles');
        } finally {
            setLoading(false);
        }
    };

    const chargerTourneesDuMois = useCallback(async (moisAnnee: string) => {
        setLoading(true);
        try {
            const [annee, mois] = moisAnnee.split('-');
            const dateDebut = new Date(parseInt(annee), parseInt(mois) - 1, 1);
            const dateFin = new Date(parseInt(annee), parseInt(mois), 0);

            const response = await fetch('/api/tournees-futures', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    collecteurId,
                    dateDebut: dateDebut.toISOString(),
                    dateFin: dateFin.toISOString()
                })
            });

            if (!response.ok) {
                throw new Error('Erreur lors du chargement des tournées');
            }

            const data = await response.json();
            setTournees(data.tournees || []);
        } catch (error) {
            console.error('Erreur lors du chargement des tournées:', error);
            toast.error('Erreur lors du chargement des tournées du mois');
        } finally {
            setLoading(false);
        }
    }, [collecteurId]);

    useEffect(() => {
        if (isOpen) {
            chargerMoisDisponibles();
        }
    }, [isOpen, collecteurId]);

    useEffect(() => {
        if (moisSelectionne) {
            chargerTourneesDuMois(moisSelectionne);
        }
    }, [moisSelectionne, chargerTourneesDuMois]);

    const toggleEntreprise = async (tournee: TourneeEntrepriseFuture) => {
        try {
            const nouvelEtat = !tournee.is_entreprise_ouverte;

            await updateEntrepriseIsOpen(
                tournee.tournee_id,
                tournee.entreprise,
                tournee.collecteur_id,
                nouvelEtat
            );

            // Mettre à jour l'état local
            setTournees(prev =>
                prev.map(t =>
                    t.tournee_id === tournee.tournee_id && t.entreprise === tournee.entreprise
                        ? { ...t, is_entreprise_ouverte: nouvelEtat }
                        : t
                )
            );

            toast.success(
                nouvelEtat
                    ? `✅ ${tournee.raison_sociale} ouverte`
                    : `🚫 ${tournee.raison_sociale} fermée`
            );
        } catch (error) {
            console.error('Erreur lors du changement d\'état:', error);
            toast.error('Erreur lors de la mise à jour');
        }
    };

    const formatDate = (date: Date) => {
        return new Date(date).toLocaleDateString('fr-FR', {
            weekday: 'short',
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        });
    };

    const formatMoisAnnee = (moisAnnee: string) => {
        const [annee, mois] = moisAnnee.split('-');
        const date = new Date(parseInt(annee), parseInt(mois) - 1, 1);
        return date.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] flex flex-col">
                {/* Header */}
                <div className="p-6 border-b border-gray-200">
                    <div className="flex justify-between items-center">
                        <div>
                            <h2 className="text-2xl font-bold text-gray-900">
                                Gestion des fermetures futures
                            </h2>
                            <p className="text-sm text-gray-600 mt-1">
                                Collecteur : <span className="font-medium">{collecteurNom}</span>
                            </p>
                        </div>
                        <button
                            onClick={onClose}
                            className="text-gray-400 hover:text-gray-600 text-2xl"
                        >
                            ×
                        </button>
                    </div>
                </div>

                {/* Sélection du mois */}
                <div className="p-6 border-b border-gray-200 bg-gray-50">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                        Sélectionner un mois (au-delà de +6 mois)
                    </label>
                    <select
                        value={moisSelectionne}
                        onChange={(e) => setMoisSelectionne(e.target.value)}
                        className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        disabled={loading}
                    >
                        {moisDisponibles.map((mois) => (
                            <option key={mois} value={mois}>
                                {formatMoisAnnee(mois)}
                            </option>
                        ))}
                    </select>
                </div>

                {/* Liste des tournées */}
                <div className="flex-1 overflow-y-auto p-6">
                    {loading ? (
                        <div className="flex justify-center items-center py-12">
                            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
                        </div>
                    ) : tournees.length === 0 ? (
                        <div className="text-center py-12 text-gray-500">
                            Aucune tournée trouvée pour ce mois
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {/* Grouper par date */}
                            {Object.entries(
                                tournees.reduce((acc, tournee) => {
                                    const dateKey = new Date(tournee.date).toISOString().split('T')[0];
                                    if (!acc[dateKey]) acc[dateKey] = [];
                                    acc[dateKey].push(tournee);
                                    return acc;
                                }, {} as Record<string, TourneeEntrepriseFuture[]>)
                            ).map(([dateKey, tourneesDuJour]) => (
                                <div key={dateKey} className="border border-gray-200 rounded-lg overflow-hidden">
                                    {/* Header de la date */}
                                    <div className="bg-gray-100 px-4 py-2 font-medium text-gray-700">
                                        {formatDate(new Date(dateKey))} - Tournée {tourneesDuJour[0]?.tournee_index}
                                    </div>

                                    {/* Liste des entreprises */}
                                    <div className="divide-y divide-gray-200">
                                        {tourneesDuJour.map((tournee) => (
                                            <div
                                                key={`${tournee.tournee_id}-${tournee.entreprise}`}
                                                className="px-4 py-3 flex items-center justify-between hover:bg-gray-50"
                                            >
                                                <div className="flex-1">
                                                    <span className="font-medium text-gray-900">
                                                        {tournee.raison_sociale}
                                                    </span>
                                                </div>

                                                <button
                                                    onClick={() => toggleEntreprise(tournee)}
                                                    className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                                                        tournee.is_entreprise_ouverte
                                                            ? 'bg-green-100 text-green-700 hover:bg-green-200'
                                                            : 'bg-red-100 text-red-700 hover:bg-red-200'
                                                    }`}
                                                >
                                                    {tournee.is_entreprise_ouverte ? '✓ Ouverte' : '✗ Fermée'}
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="p-6 border-t border-gray-200 bg-gray-50">
                    <div className="flex justify-between items-center">
                        <p className="text-sm text-gray-600">
                            {tournees.length} tournée{tournees.length > 1 ? 's' : ''} trouvée{tournees.length > 1 ? 's' : ''}
                        </p>
                        <button
                            onClick={onClose}
                            className="px-6 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700 transition-colors"
                        >
                            Fermer
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
