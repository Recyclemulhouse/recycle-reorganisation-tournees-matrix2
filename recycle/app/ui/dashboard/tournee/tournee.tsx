import React, { useRef, useState, useEffect } from 'react';
import { Reorder } from 'framer-motion';
import { useDrop } from 'react-dnd';
import { ClientData, TourneeEntreprise, Collecteur } from '@/app/lib/definition';
import { useTourneesEntreprise } from '@/app/contexte/tourneesEntrepriseContexte';
import { addNewTourneeEntreprise, updateIndexTourneeEntreprise, updateTourneeEntreprise, createMissingTourneeEntreprises, annulerTournee, restaurerTournee } from '@/app/lib/actionsTournees';
import { useTournee } from '@/app/contexte/tourneeContexte';
import { format } from 'date-fns';
import TourneesEntreprise from './tourneesentreprise';
import DataSeauxCaParTournee from './DataSeauxCaParTournee';
import { useRefreshData } from './gestionnaire';
import { ChevronDownIcon, ChevronUpIcon, ArrowRightIcon, XMarkIcon, ArrowUturnLeftIcon } from '@heroicons/react/24/solid';
import TransferModal from './TransferModal';
import MissingCompaniesModal from './MissingCompaniesModal';
import toast from 'react-hot-toast';
import { useRouter } from 'next/navigation';

interface TourneeProps {
    tournee_id: string;
    nbTournee: number;
    date: Date;
    tournee_exceptionnelle: Boolean;
    statut_tournee?: string | null;
    redistribution_validee?: boolean; // ← REC-114
    collecteurId?: string;
    collecteurs?: Collecteur[];
    onExpandedChange?: (tourneeId: string, isExpanded: boolean) => void;
}

interface DragItemClient {
    type: 'CLIENT';
    client: ClientData;
}

interface DragItemTourneeEntreprise {
    type: 'TOURNEE_ENTREPRISE';
    tourneeEntreprise: TourneeEntreprise;
}

type DragItem = DragItemClient | DragItemTourneeEntreprise;

const Tournee = ({ tournee_id, nbTournee, date, tournee_exceptionnelle, statut_tournee, redistribution_validee = false, collecteurId, collecteurs = [], onExpandedChange }: TourneeProps) => {
    const router = useRouter();
    const dropRef = useRef<HTMLDivElement>(null);
    const { tourneesEntreprise, setTourneesEntreprise, getTourneesEntrepriseByTourneeId } = useTourneesEntreprise();
    const refreshData = useRefreshData();
    const { getAllFutureTourneeFromContext, isExceptionnal } = useTournee();
    const [isExpanded, setIsExpanded] = useState(true);
    const [showTransferModal, setShowTransferModal] = useState(false);
    const [showMissingModal, setShowMissingModal] = useState(false);
    const [showCancelModal, setShowCancelModal] = useState(false);
    const [showRestoreModal, setShowRestoreModal] = useState(false);
    const [motifAnnulation, setMotifAnnulation] = useState('');
    const [isAnnulee, setIsAnnulee] = useState(statut_tournee === 'annulée');
    const [isAnnulationLoading, setIsAnnulationLoading] = useState(false);
    const [isRestoreLoading, setIsRestoreLoading] = useState(false);
    const [missingCompanies, setMissingCompanies] = useState<any[]>([]);
    const [localOrder, setLocalOrder] = useState<TourneeEntreprise[]>([]);
    const isSavingRef = useRef(false);
    const hasChangedRef = useRef(false);

    useEffect(() => {
        setIsAnnulee(statut_tournee === 'annulée');
    }, [statut_tournee]);

    const toggleExpanded = () => {
        const newExpandedState = !isExpanded;
        setIsExpanded(newExpandedState);
        onExpandedChange?.(tournee_id, newExpandedState);
    };

    const handleTransferClick = (e: React.MouseEvent) => {
        e.stopPropagation();
        setShowTransferModal(true);
    };

    const handleTransferComplete = () => refreshData();

    const handleAnnulerClick = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (isAnnulee) return;
        setShowCancelModal(true);
    };

    const handleRestaurerClick = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (!isAnnulee || redistribution_validee) return;
        setShowRestoreModal(true);
    };

    const handleConfirmAnnulation = async () => {
        setIsAnnulationLoading(true);
        try {
            const result = await annulerTournee(tournee_id, motifAnnulation);
            if (result.success) {
                toast.success('Tournée annulée — redirection vers la redistribution...');
                setIsAnnulee(true);
                setShowCancelModal(false);
                setMotifAnnulation('');
                refreshData();
                router.push(`/redistribution?tournee_id=${tournee_id}`);
            } else {
                toast.error(result.message);
            }
        } catch {
            toast.error('Erreur lors de l\'annulation');
        } finally {
            setIsAnnulationLoading(false);
        }
    };

    const handleConfirmRestauration = async () => {
        setIsRestoreLoading(true);
        try {
            const result = await restaurerTournee(tournee_id);
            if (result.success) {
                toast.success('Tournée restaurée avec succès');
                setIsAnnulee(false);
                setShowRestoreModal(false);
                refreshData();
            } else {
                toast.error(result.message);
            }
        } catch {
            toast.error('Erreur lors de la restauration');
        } finally {
            setIsRestoreLoading(false);
        }
    };

    const handleCreateMissingCompanies = async (companies: any[]) => {
        try {
            const result = await createMissingTourneeEntreprises(companies);
            if (result.success) {
                refreshData();
            } else {
                throw new Error(result.error || 'Erreur lors de la création');
            }
        } catch (error) {
            console.error('Erreur création entreprises:', error);
            throw error;
        }
    };

    useEffect(() => {
        const currentItems = getTourneesEntrepriseByTourneeId(tournee_id);
        if (currentItems && currentItems.length > 0 && localOrder.length === 0) {
            setLocalOrder(currentItems);
        }
    }, [tourneesEntreprise, tournee_id, getTourneesEntrepriseByTourneeId, localOrder.length]);

    useEffect(() => {
        onExpandedChange?.(tournee_id, true);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const saveOrderToDB = async (finalOrder: TourneeEntreprise[]) => {
        const table_tournee_id: string[] = [];
        const table_tournee_entreprise_index: number[] = [];
        const table_entreprise: string[] = [];
        const table_collecteur_id: string[] = [];

        finalOrder.forEach((item, index) => {
            table_tournee_id.push(item.tournee_id);
            table_tournee_entreprise_index.push(index);
            table_entreprise.push(item.entreprise);
            table_collecteur_id.push(item.collecteur_id);

            if (!isExceptionnal(tournee_id)) {
                getAllFutureTourneeFromContext(item).forEach((tournee) => {
                    table_tournee_id.push(tournee.tournee_id);
                    table_tournee_entreprise_index.push(index);
                    table_entreprise.push(item.entreprise);
                    table_collecteur_id.push(item.collecteur_id);
                });
            }
        });

        try {
            const result = await updateIndexTourneeEntreprise(table_tournee_id, table_tournee_entreprise_index, table_entreprise, table_collecteur_id);
            if (result.success) {
                toast.success(`Ordre mis à jour (${result.count} tournées)`);
                if (result.missingDetails && result.missingDetails.length > 0) {
                    setMissingCompanies(result.missingDetails);
                    setShowMissingModal(true);
                }
                setTourneesEntreprise((prevTourneesEntreprise) => {
                    const otherElements = prevTourneesEntreprise.filter(el => el.tournee_id !== tournee_id);
                    return [...otherElements, ...finalOrder];
                });
            } else {
                toast.error(result.error || 'Erreur lors de la mise à jour de l\'ordre');
            }
        } catch (error) {
            console.error('Erreur lors de la réorganisation:', error);
            toast.error('Erreur lors de la mise à jour de l\'ordre des tournées');
        }
    };

    const handleDropAsync = async (item: DragItem) => {
        if ('client' in item) {
            if (!collecteurId) {
                alert('Veuillez sélectionner un collecteur avant d\'ajouter des entreprises');
                return;
            }
            const newTourneeEntreprise: TourneeEntreprise = {
                entreprise: item.client.entreprise,
                tournee_id,
                collecteur_id: collecteurId,
                tournee_entreprise_index: getTourneesEntrepriseByTourneeId(tournee_id).length,
                date,
                commentaire_gestionnaire: '',
                commentaire_collecteur: '',
                incident_archived: false,
                incident_archived_at: null,
                nb_seaux_effectif_5l: -1,
                nb_seaux_effectif_22l: -1,
                nb_seaux_effectif_120l: -1,
                is_entreprise_ouverte: true,
                statut_tournee_entreprise: null,
                heure_debut_tournee_entreprise: null,
                heure_fin_tournee_entreprise: null,
            };

            const table_tournee_id = [newTourneeEntreprise.tournee_id];
            const table_tournee_entreprise_index = [newTourneeEntreprise.tournee_entreprise_index];
            const table_date = [format(newTourneeEntreprise.date, 'yyyy-MM-dd')];
            const table_commentaire_gestionnaire = [newTourneeEntreprise.commentaire_gestionnaire];
            const table_commentaire_collecteur = [newTourneeEntreprise.commentaire_collecteur];
            const table_nb_seaux_effectif_5l = [newTourneeEntreprise.nb_seaux_effectif_5l];
            const table_nb_seaux_effectif_22l = [newTourneeEntreprise.nb_seaux_effectif_22l];
            const table_nb_seaux_effectif_120l = [newTourneeEntreprise.nb_seaux_effectif_120l];

            if (!isExceptionnal(tournee_id)) {
                getAllFutureTourneeFromContext(newTourneeEntreprise).forEach((tournee) => {
                    table_tournee_id.push(tournee.tournee_id);
                    table_tournee_entreprise_index.push(newTourneeEntreprise.tournee_entreprise_index);
                    table_date.push(format(tournee.date, 'yyyy-MM-dd'));
                    table_commentaire_gestionnaire.push(newTourneeEntreprise.commentaire_gestionnaire);
                    table_commentaire_collecteur.push(newTourneeEntreprise.commentaire_collecteur);
                    table_nb_seaux_effectif_5l.push(newTourneeEntreprise.nb_seaux_effectif_5l);
                    table_nb_seaux_effectif_22l.push(newTourneeEntreprise.nb_seaux_effectif_22l);
                    table_nb_seaux_effectif_120l.push(newTourneeEntreprise.nb_seaux_effectif_120l);
                });
            }

            const result = await addNewTourneeEntreprise(
                newTourneeEntreprise.entreprise,
                table_tournee_id, table_tournee_entreprise_index, table_date,
                table_commentaire_gestionnaire, table_commentaire_collecteur,
                table_nb_seaux_effectif_5l, table_nb_seaux_effectif_22l, table_nb_seaux_effectif_120l,
                collecteurId
            );
            if (result.success) { toast.success(result.message); refreshData(); }
            else { toast.error(result.message); }

        } else if ('tourneeEntreprise' in item) {
            if (item.tourneeEntreprise.tournee_id === tournee_id) return;
            if (!collecteurId) {
                alert('Veuillez sélectionner un collecteur avant de déplacer des entreprises');
                return;
            }

            const newTourneeEntreprise: TourneeEntreprise = {
                entreprise: item.tourneeEntreprise.entreprise,
                tournee_id,
                collecteur_id: collecteurId,
                tournee_entreprise_index: getTourneesEntrepriseByTourneeId(tournee_id).length,
                date,
                commentaire_gestionnaire: item.tourneeEntreprise.commentaire_gestionnaire,
                commentaire_collecteur: item.tourneeEntreprise.commentaire_collecteur,
                incident_archived: item.tourneeEntreprise.incident_archived,
                incident_archived_at: item.tourneeEntreprise.incident_archived_at,
                nb_seaux_effectif_5l: item.tourneeEntreprise.nb_seaux_effectif_5l,
                nb_seaux_effectif_22l: item.tourneeEntreprise.nb_seaux_effectif_22l,
                nb_seaux_effectif_120l: item.tourneeEntreprise.nb_seaux_effectif_120l,
                is_entreprise_ouverte: true,
                statut_tournee_entreprise: null,
                heure_debut_tournee_entreprise: null,
                heure_fin_tournee_entreprise: null,
            };

            const table_tournee_id = [newTourneeEntreprise.tournee_id];
            const table_tournee_entreprise_index = [newTourneeEntreprise.tournee_entreprise_index];
            const table_date = [format(newTourneeEntreprise.date, 'yyyy-MM-dd')];
            const table_anciennes_tournees = [item.tourneeEntreprise.tournee_id];
            const table_nouveaux_collecteur_id = [collecteurId];

            if (!isExceptionnal(tournee_id)) {
                getAllFutureTourneeFromContext(newTourneeEntreprise).forEach((tournee) => {
                    table_tournee_id.push(tournee.tournee_id);
                    table_tournee_entreprise_index.push(newTourneeEntreprise.tournee_entreprise_index);
                    table_date.push(format(tournee.date, 'yyyy-MM-dd'));
                    table_nouveaux_collecteur_id.push(collecteurId);
                });
                getAllFutureTourneeFromContext(item.tourneeEntreprise)
                    .forEach((t) => table_anciennes_tournees.push(t.tournee_id));
            }

            const result = await updateTourneeEntreprise(
                newTourneeEntreprise.entreprise,
                table_anciennes_tournees, table_tournee_id, table_tournee_entreprise_index,
                table_date, table_nouveaux_collecteur_id
            );
            if (result.success) { toast.success(result.message); refreshData(); }
            else { toast.error(result.message); }
        }
    };

    const [{ isOver }, drop] = useDrop<DragItem, void, { isOver: boolean }>({
        accept: ['CLIENT', 'TOURNEE_ENTREPRISE'],
        drop: (item) => { handleDropAsync(item); },
        collect: (monitor) => ({ isOver: !!monitor.isOver() }),
    }, [tourneesEntreprise, tournee_id]);

    drop(dropRef);

    const handleReorder = (newOrder: TourneeEntreprise[]) => {
        setLocalOrder(newOrder);
        hasChangedRef.current = true;
    };

    return (
        <>
            <div ref={dropRef} className={`w-full flex flex-col outline outline-gray-100 drop-zone h-full ${isOver ? 'bg-green-100' : 'bg-white'} ${isAnnulee ? 'opacity-60' : ''}`}>
                <div
                    className={`tracking-wider rounded-t-md p-5 ${
                        isAnnulee ? 'bg-gray-500'
                            : tournee_exceptionnelle === true ? 'bg-orange-800'
                                : 'bg-green-800'
                    } text-white select-none cursor-pointer flex items-center justify-between hover:opacity-90 transition-opacity`}
                    onClick={toggleExpanded}
                >
                    <span className={isAnnulee ? 'line-through opacity-70' : ''}>
                        Tournée {nbTournee}{isAnnulee ? ' — Annulée' : ''}
                    </span>
                    <div className="flex items-center space-x-2">
                        {/* Restaurer — visible si annulée, désactivé si redistribution validée */}
                        {isAnnulee && (
                            <button
                                onClick={redistribution_validee ? undefined : handleRestaurerClick}
                                disabled={redistribution_validee}
                                className={`p-1 rounded-full transition-colors ${
                                    redistribution_validee
                                        ? 'opacity-40 cursor-not-allowed'
                                        : 'hover:bg-green-500 hover:bg-opacity-80'
                                }`}
                                title={redistribution_validee ? 'Redistribution déjà validée — restauration impossible' : 'Restaurer la tournée'}
                            >
                                <ArrowUturnLeftIcon className="w-4 h-4" />
                            </button>
                        )}
                        {/* Annuler — visible si non annulée */}
                        {!isAnnulee && (
                            <button
                                onClick={handleAnnulerClick}
                                className="p-1 rounded-full hover:bg-red-500 hover:bg-opacity-80 transition-colors"
                                title="Annuler la tournée"
                            >
                                <XMarkIcon className="w-4 h-4" />
                            </button>
                        )}
                        {/* Transfert */}
                        <button
                            onClick={handleTransferClick}
                            className="p-1 rounded-full hover:bg-white hover:bg-opacity-20 transition-colors"
                            title="Transférer la tournée complète"
                        >
                            <ArrowRightIcon className="w-4 h-4" />
                        </button>
                        {isExpanded ? <ChevronUpIcon className="w-5 h-5" /> : <ChevronDownIcon className="w-5 h-5" />}
                    </div>
                </div>

                {isExpanded && localOrder.length > 0 && (
                    <div
                        onPointerUp={async () => {
                            if (hasChangedRef.current && !isSavingRef.current) {
                                isSavingRef.current = true;
                                await saveOrderToDB(localOrder);
                                hasChangedRef.current = false;
                                isSavingRef.current = false;
                            }
                        }}
                    >
                        <Reorder.Group values={localOrder} onReorder={handleReorder}>
                            <div className="flex flex-col w-full min-h-[150px] overflow-y-auto pb-24">
                                {localOrder.map((item) => (
                                    <TourneesEntreprise
                                        key={item.entreprise}
                                        tourneeEntreprise={item}
                                        collecteurs={collecteurs}
                                    />
                                ))}
                            </div>
                        </Reorder.Group>
                    </div>
                )}
            </div>

            {isExpanded && (
                <DataSeauxCaParTournee tournee_id={tournee_id} tournee_exceptionnelle={tournee_exceptionnelle} nbTournee={nbTournee} />
            )}

            {collecteurId && (
                <TransferModal
                    isOpen={showTransferModal}
                    onClose={() => setShowTransferModal(false)}
                    tourneeId={tournee_id}
                    collecteurSource={collecteurId}
                    collecteurs={collecteurs}
                    onTransferComplete={handleTransferComplete}
                />
            )}

            <MissingCompaniesModal
                isOpen={showMissingModal}
                onClose={() => setShowMissingModal(false)}
                missingCompanies={missingCompanies}
                onCreateAll={handleCreateMissingCompanies}
            />

            {/* Modale annulation */}
            {showCancelModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50" onClick={() => setShowCancelModal(false)}>
                    <div className="bg-white rounded-xl shadow-2xl p-6 w-full max-w-md mx-4" onClick={(e) => e.stopPropagation()}>
                        <h2 className="text-lg font-bold text-gray-800 mb-1">Annuler la tournée {nbTournee}</h2>
                        <p className="text-sm text-gray-500 mb-4">
                            Cette action marquera la tournée comme <strong>annulée</strong> et redirigera vers la redistribution.
                        </p>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                            Motif <span className="text-gray-400">(optionnel)</span>
                        </label>
                        <textarea
                            className="w-full border border-gray-300 rounded-md p-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-400 resize-none"
                            rows={3}
                            placeholder="Ex: Intempéries, manque de personnel..."
                            value={motifAnnulation}
                            onChange={(e) => setMotifAnnulation(e.target.value)}
                        />
                        <div className="flex justify-end gap-3 mt-4">
                            <button
                                onClick={() => { setShowCancelModal(false); setMotifAnnulation(''); }}
                                className="px-4 py-2 text-sm rounded-md border border-gray-300 text-gray-700 hover:bg-gray-50 transition"
                                disabled={isAnnulationLoading}
                            >
                                Retour
                            </button>
                            <button
                                onClick={handleConfirmAnnulation}
                                disabled={isAnnulationLoading}
                                className="px-4 py-2 text-sm rounded-md bg-red-600 text-white hover:bg-red-700 transition disabled:opacity-50"
                            >
                                {isAnnulationLoading ? 'Annulation...' : 'Confirmer l\'annulation'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modale restauration */}
            {showRestoreModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50" onClick={() => setShowRestoreModal(false)}>
                    <div className="bg-white rounded-xl shadow-2xl p-6 w-full max-w-md mx-4" onClick={(e) => e.stopPropagation()}>
                        <h2 className="text-lg font-bold text-gray-800 mb-1">Restaurer la tournée {nbTournee}</h2>
                        <p className="text-sm text-gray-500 mb-4">
                            Cette action remettra la tournée dans son état normal.
                            Les clients redistribués sur d'autres tournées ne seront <strong>pas</strong> automatiquement retirés.
                        </p>
                        <div className="flex justify-end gap-3 mt-4">
                            <button
                                onClick={() => setShowRestoreModal(false)}
                                className="px-4 py-2 text-sm rounded-md border border-gray-300 text-gray-700 hover:bg-gray-50 transition"
                                disabled={isRestoreLoading}
                            >
                                Annuler
                            </button>
                            <button
                                onClick={handleConfirmRestauration}
                                disabled={isRestoreLoading}
                                className="px-4 py-2 text-sm rounded-md bg-green-600 text-white hover:bg-green-700 transition disabled:opacity-50"
                            >
                                {isRestoreLoading ? 'Restauration...' : 'Confirmer la restauration'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
};

export default Tournee;