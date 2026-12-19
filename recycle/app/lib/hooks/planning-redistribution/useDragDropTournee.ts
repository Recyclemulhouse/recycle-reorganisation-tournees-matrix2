import { useCallback } from 'react';
import { TourneeEntreprise } from '@/app/lib/definition';
import { updateTourneeEntreprise } from '@/app/lib/actionsTournees';
import { useTourneesEntreprise } from '@/app/contexte/tourneesEntrepriseContexte';
import toast from 'react-hot-toast';
import { format } from 'date-fns';

export function useDragDropTournee(refresh: () => void) {
    const { setTourneesEntreprise } = useTourneesEntreprise();

    const handleDrop = useCallback(async (
        tourneeEntreprise: TourneeEntreprise,
        targetTourneeId: string,
        targetCollecteurId: string,
        targetDate: Date,
    ) => {
        // Pas de drop sur la même tournée
        if (tourneeEntreprise.tournee_id === targetTourneeId) return;

        const newDate = format(targetDate, 'yyyy-MM-dd');

        try {
            // Optimistic update local
            setTourneesEntreprise(prev => {
                const filtered = prev.filter(te =>
                    !(te.entreprise === tourneeEntreprise.entreprise &&
                        te.tournee_id === tourneeEntreprise.tournee_id)
                );
                const newIndex = prev.filter(te => te.tournee_id === targetTourneeId).length;
                return [...filtered, {
                    ...tourneeEntreprise,
                    tournee_id: targetTourneeId,
                    collecteur_id: targetCollecteurId,
                    date: targetDate,
                    tournee_entreprise_index: newIndex,
                }];
            });

            const result = await updateTourneeEntreprise(
                tourneeEntreprise.entreprise,
                [tourneeEntreprise.tournee_id],
                [targetTourneeId],
                [0],
                [newDate],
                [targetCollecteurId],
            );

            if (result.success) {
                toast.success('Client déplacé');
                refresh();
            } else {
                toast.error(result.message ?? 'Erreur lors du déplacement');
                refresh(); // revert
            }
        } catch {
            toast.error('Erreur lors du déplacement');
            refresh();
        }
    }, [setTourneesEntreprise, refresh]);

    return { handleDrop };
}