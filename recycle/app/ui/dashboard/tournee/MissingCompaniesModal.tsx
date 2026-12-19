'use client';

import { useState } from 'react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import toast from 'react-hot-toast';

interface MissingCompany {
    entrepriseId: string;
    entrepriseNom: string;
    tourneeId: string;
    collecteurId: string;
    tourneeDate: Date;
    position: number;
}

interface MissingCompaniesModalProps {
    isOpen: boolean;
    onClose: () => void;
    missingCompanies: MissingCompany[];
    onCreateAll: (companies: MissingCompany[]) => Promise<void>;
}

export default function MissingCompaniesModal({
    isOpen,
    onClose,
    missingCompanies,
    onCreateAll
}: MissingCompaniesModalProps) {
    const [creating, setCreating] = useState(false);
    const [selectedCompanies, setSelectedCompanies] = useState<Set<number>>(
        new Set(missingCompanies.map((_, index) => index))
    );

    if (!isOpen || missingCompanies.length === 0) return null;

    const toggleSelection = (index: number) => {
        const newSelection = new Set(selectedCompanies);
        if (newSelection.has(index)) {
            newSelection.delete(index);
        } else {
            newSelection.add(index);
        }
        setSelectedCompanies(newSelection);
    };

    const handleCreateSelected = async () => {
        const companiesToCreate = missingCompanies.filter((_, index) => selectedCompanies.has(index));

        if (companiesToCreate.length === 0) {
            toast.error('Aucune entreprise sélectionnée');
            return;
        }

        setCreating(true);
        try {
            await onCreateAll(companiesToCreate);
            toast.success(`${companiesToCreate.length} entreprise${companiesToCreate.length > 1 ? 's' : ''} créée${companiesToCreate.length > 1 ? 's' : ''}`);
            onClose();
        } catch (error) {
            console.error('Erreur création entreprises:', error);
            toast.error('Erreur lors de la création');
        } finally {
            setCreating(false);
        }
    };

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg shadow-xl max-w-3xl w-full mx-4 max-h-[80vh] flex flex-col">
                {/* Header */}
                <div className="px-6 py-4 border-b border-gray-200">
                    <h2 className="text-xl font-semibold text-gray-900">
                        Entreprises manquantes dans certaines semaines
                    </h2>
                    <p className="text-sm text-gray-600 mt-1">
                        {missingCompanies.length} entrée{missingCompanies.length > 1 ? 's' : ''} manquante{missingCompanies.length > 1 ? 's' : ''} détectée{missingCompanies.length > 1 ? 's' : ''}
                    </p>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-y-auto px-6 py-4">
                    <div className="space-y-3">
                        {missingCompanies.map((company, index) => (
                            <div
                                key={`${company.tourneeId}-${company.entrepriseId}`}
                                className={`border rounded-lg p-4 ${
                                    selectedCompanies.has(index)
                                        ? 'border-blue-500 bg-blue-50'
                                        : 'border-gray-200 bg-white'
                                }`}
                            >
                                <div className="flex items-start justify-between">
                                    <div className="flex items-start space-x-3 flex-1">
                                        <input
                                            type="checkbox"
                                            checked={selectedCompanies.has(index)}
                                            onChange={() => toggleSelection(index)}
                                            className="mt-1 h-4 w-4 text-blue-600 rounded border-gray-300"
                                        />
                                        <div className="flex-1">
                                            <h3 className="font-medium text-gray-900">
                                                {company.entrepriseNom}
                                            </h3>
                                            <div className="mt-2 grid grid-cols-2 gap-2 text-sm text-gray-600">
                                                <div>
                                                    <span className="font-medium">Semaine :</span>{' '}
                                                    {format(new Date(company.tourneeDate), "dd MMMM yyyy", { locale: fr })}
                                                </div>
                                                <div>
                                                    <span className="font-medium">Position :</span>{' '}
                                                    {company.position + 1}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Footer */}
                <div className="px-6 py-4 border-t border-gray-200 flex justify-between items-center">
                    <div className="text-sm text-gray-600">
                        {selectedCompanies.size} sur {missingCompanies.length} sélectionnée{selectedCompanies.size > 1 ? 's' : ''}
                    </div>
                    <div className="flex space-x-3">
                        <button
                            onClick={onClose}
                            disabled={creating}
                            className="px-4 py-2 text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200 disabled:opacity-50"
                        >
                            Annuler
                        </button>
                        <button
                            onClick={handleCreateSelected}
                            disabled={creating || selectedCompanies.size === 0}
                            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
                        >
                            {creating ? (
                                <>
                                    <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                    </svg>
                                    Création...
                                </>
                            ) : (
                                `Créer ${selectedCompanies.size > 0 ? selectedCompanies.size : ''} ${selectedCompanies.size > 1 ? 'entreprises' : 'entreprise'}`
                            )}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
