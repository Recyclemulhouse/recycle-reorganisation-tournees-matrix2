import React, { useState } from 'react';
import { XMarkIcon, ArrowRightIcon, CheckCircleIcon } from '@heroicons/react/24/solid';
import { Collecteur } from '@/app/lib/definition';
import { transfererTourneeComplete, transfererTourneeCompleteFuture } from '@/app/lib/actionsTournees';
import toast from 'react-hot-toast';

interface TransferModalProps {
  isOpen: boolean;
  onClose: () => void;
  tourneeId: string;
  collecteurSource: string;
  collecteurs: Collecteur[];
  onTransferComplete: () => void;
}

const JOURS_SEMAINE = [
  { value: 'lundi', label: 'Lundi' },
  { value: 'mardi', label: 'Mardi' },
  { value: 'mercredi', label: 'Mercredi' },
  { value: 'jeudi', label: 'Jeudi' },
  { value: 'vendredi', label: 'Vendredi' }
] as const;

export default function TransferModal({ 
  isOpen, 
  onClose, 
  tourneeId, 
  collecteurSource, 
  collecteurs, 
  onTransferComplete 
}: TransferModalProps) {
  const [selectedDay, setSelectedDay] = useState<'lundi' | 'mardi' | 'mercredi' | 'jeudi' | 'vendredi'>('lundi');
  const [selectedTourneeNumber, setSelectedTourneeNumber] = useState<number>(1);
  const [selectedCollector, setSelectedCollector] = useState<string>('');
  const [transferMode, setTransferMode] = useState<'semaine' | 'futur'>('semaine');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string>('');
  const [currentOffsetMonths, setCurrentOffsetMonths] = useState(0);
  const [hasMoreToTransfer, setHasMoreToTransfer] = useState(false);

  const handleTransfer = async (continueNext: boolean = false) => {
    if (!selectedCollector) {
      setError('Veuillez sélectionner un collecteur de destination');
      toast.error('Veuillez sélectionner un collecteur de destination');
      return;
    }

    if (selectedCollector === collecteurSource) {
      setError('Le collecteur de destination doit être différent du collecteur source');
      toast.error('Le collecteur de destination doit être différent du collecteur source');
      return;
    }

    setIsLoading(true);
    setError('');

    try {
      let result;

      if (transferMode === 'futur') {
        // Migration sur les semaines futures (3 mois)
        const offsetToUse = continueNext ? currentOffsetMonths : 0;

        result = await transfererTourneeCompleteFuture(
          tourneeId,
          collecteurSource,
          selectedCollector,
          selectedDay,
          selectedTourneeNumber,
          offsetToUse
        );

        if (result.success) {
          toast.success(result.message);
          setHasMoreToTransfer(result.hasMore || false);
          setCurrentOffsetMonths(result.nextOffsetMonths || 0);
          onTransferComplete();

          if (!result.hasMore) {
            // Tout est migré, fermer le modal
            onClose();
            resetForm();
          }
        } else {
          toast.error(result.message || 'Erreur lors de la migration');
          setError(result.message || 'Erreur lors de la migration');
        }
      } else {
        // Migration de la semaine actuelle uniquement (comportement original)
        result = await transfererTourneeComplete(
          tourneeId,
          collecteurSource,
          selectedCollector,
          selectedDay,
          selectedTourneeNumber
        );

        if (result.success) {
          toast.success('✅ Transfert de la semaine effectué avec succès !');
          onTransferComplete();
          onClose();
          resetForm();
        } else {
          toast.error(result.message || 'Erreur lors du transfert');
          setError(result.message || 'Erreur lors du transfert');
        }
      }
    } catch (err) {
      const errorMessage = 'Erreur lors du transfert : ' + (err instanceof Error ? err.message : 'Erreur inconnue');
      toast.error(errorMessage);
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const resetForm = () => {
    setSelectedDay('lundi');
    setSelectedTourneeNumber(1);
    setSelectedCollector('');
    setTransferMode('semaine');
    setCurrentOffsetMonths(0);
    setHasMoreToTransfer(false);
  };

  const handleClose = () => {
    if (!isLoading) {
      resetForm();
      setError('');
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 w-full max-w-md mx-4">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-900">
            Transférer la tournée complète
          </h3>
          <button
            onClick={handleClose}
            disabled={isLoading}
            className="text-gray-400 hover:text-gray-600 disabled:opacity-50"
          >
            <XMarkIcon className="w-6 h-6" />
          </button>
        </div>

        <div className="space-y-4">
          {/* Sélection du mode de transfert */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Mode de transfert
            </label>
            <div className="flex gap-4">
              <label className="flex items-center">
                <input
                  type="radio"
                  value="semaine"
                  checked={transferMode === 'semaine'}
                  onChange={(e) => setTransferMode(e.target.value as 'semaine' | 'futur')}
                  disabled={isLoading}
                  className="mr-2"
                />
                <span className="text-sm">Semaine actuelle uniquement</span>
              </label>
              <label className="flex items-center">
                <input
                  type="radio"
                  value="futur"
                  checked={transferMode === 'futur'}
                  onChange={(e) => setTransferMode(e.target.value as 'semaine' | 'futur')}
                  disabled={isLoading}
                  className="mr-2"
                />
                <span className="text-sm">Toutes les semaines futures (par 3 mois)</span>
              </label>
            </div>
          </div>

          {/* Sélection du jour */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Jour de la semaine
            </label>
            <select
              value={selectedDay}
              onChange={(e) => setSelectedDay(e.target.value as typeof selectedDay)}
              disabled={isLoading}
              className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-green-500 focus:border-green-500 disabled:opacity-50"
            >
              {JOURS_SEMAINE.map((jour) => (
                <option key={jour.value} value={jour.value}>
                  {jour.label}
                </option>
              ))}
            </select>
          </div>

          {/* Sélection du numéro de tournée */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Numéro de tournée
            </label>
            <select
              value={selectedTourneeNumber}
              onChange={(e) => setSelectedTourneeNumber(parseInt(e.target.value))}
              disabled={isLoading}
              className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-green-500 focus:border-green-500 disabled:opacity-50"
            >
              {[1, 2, 3, 4, 5].map((num) => (
                <option key={num} value={num}>
                  Tournée {num}
                </option>
              ))}
            </select>
          </div>

          {/* Sélection du collecteur */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Collecteur de destination
            </label>
            <select
              value={selectedCollector}
              onChange={(e) => setSelectedCollector(e.target.value)}
              disabled={isLoading}
              className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-green-500 focus:border-green-500 disabled:opacity-50"
            >
              <option value="">Sélectionner un collecteur</option>
              {collecteurs
                .filter(collecteur => collecteur.collecteur_id !== collecteurSource)
                .map((collecteur) => (
                  <option key={collecteur.collecteur_id} value={collecteur.collecteur_id}>
                    {collecteur.nom}
                  </option>
                ))}
            </select>
          </div>

          {/* Message d'erreur */}
          {error && (
            <div className="text-red-600 text-sm bg-red-50 p-2 rounded">
              {error}
            </div>
          )}

          {/* Informations sur le transfert */}
          {transferMode === 'semaine' ? (
            <>
              <div className="bg-blue-50 p-3 rounded text-sm text-blue-800">
                <p className="font-medium">Information :</p>
                <p>Cette action va transférer uniquement la semaine actuelle et marquer les semaines comme exceptionnelles.</p>
              </div>

              <div className="bg-yellow-50 p-3 rounded text-sm text-yellow-800">
                <p className="font-medium">⚠️ Important :</p>
                <p>Les tournées de destination doivent être vides. Si elles contiennent déjà des entreprises, le transfert sera annulé.</p>
              </div>
            </>
          ) : (
            <>
              <div className="bg-green-50 p-3 rounded text-sm text-green-800">
                <p className="font-medium">✨ Migration futures :</p>
                <p>Cette action va migrer toutes les entreprises de cette tournée vers le collecteur de destination pour toutes les semaines futures, par tranches de 3 mois. Les semaines ne seront PAS marquées comme exceptionnelles.</p>
              </div>

              {hasMoreToTransfer && (
                <div className="bg-blue-50 p-3 rounded text-sm text-blue-800 border border-blue-200">
                  <p className="font-medium flex items-center">
                    <CheckCircleIcon className="w-5 h-5 mr-2" />
                    Migration partielle effectuée !
                  </p>
                  <p>Il reste des tournées à migrer. Cliquez sur &quot;Continuer les 3 mois suivants&quot; pour poursuivre.</p>
                </div>
              )}
            </>
          )}
        </div>

        {/* Boutons d'action */}
        <div className="flex justify-end space-x-3 mt-6">
          <button
            onClick={handleClose}
            disabled={isLoading}
            className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 border border-gray-300 rounded-md hover:bg-gray-200 disabled:opacity-50"
          >
            {hasMoreToTransfer ? 'Terminer plus tard' : 'Annuler'}
          </button>

          {hasMoreToTransfer && transferMode === 'futur' && (
            <button
              onClick={() => handleTransfer(true)}
              disabled={isLoading}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700 disabled:opacity-50 flex items-center"
            >
              {isLoading ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                  Migration...
                </>
              ) : (
                <>
                  <ArrowRightIcon className="w-4 h-4 mr-2" />
                  Continuer les 3 mois suivants
                </>
              )}
            </button>
          )}

          <button
            onClick={() => handleTransfer(false)}
            disabled={isLoading || !selectedCollector}
            className="px-4 py-2 text-sm font-medium text-white bg-green-600 border border-transparent rounded-md hover:bg-green-700 disabled:opacity-50 flex items-center"
          >
            {isLoading ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                {transferMode === 'futur' ? 'Migration...' : 'Transfert...'}
              </>
            ) : (
              <>
                <ArrowRightIcon className="w-4 h-4 mr-2" />
                {transferMode === 'futur' ? 'Migrer (3 premiers mois)' : 'Transférer'}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
