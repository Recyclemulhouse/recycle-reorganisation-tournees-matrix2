'use client';

interface HeaderStatsProps {
    nbCollecteurs: number;
    tourneesAnnulees: number;
    tourneesRemaniees: number;
}

export function HeaderStats({
                                nbCollecteurs,
                                tourneesAnnulees,
                                tourneesRemaniees,
                            }: HeaderStatsProps) {
    return (
        <div className="flex flex-wrap justify-end gap-3">
            <div className="w-[190px] rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-400">
                    Collecteurs
                </p>
                <p className="text-3xl font-bold text-gray-800">{nbCollecteurs}</p>
            </div>

            <div className="w-[190px] rounded-xl border border-orange-100 bg-white p-4 shadow-sm">
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-orange-400">
                    Annulées
                </p>
                <p className="text-3xl font-bold text-orange-500">{tourneesAnnulees}</p>
            </div>

            <div className="w-[190px] rounded-xl border border-green-100 bg-white p-4 shadow-sm">
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-green-500">
                    Redistribuées
                </p>
                <p className="text-3xl font-bold text-green-600">{tourneesRemaniees}</p>
            </div>
        </div>
    );
}