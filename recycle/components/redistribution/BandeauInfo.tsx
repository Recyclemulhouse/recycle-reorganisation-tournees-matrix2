"use client";

const VERT       = "#166534";
const VERT_CLAIR = "#dcfce7";
const VERT_MOYEN = "#16a34a";

interface BandeauInfoProps {
    modeSemaine: boolean;
    horizon: "J-1" |"J+1" | "J+2";
    jourActifDate: string | null;
    clientsAnnulesCount: number;   // clients restants à redistribuer
    totalNew: number;               // clients déjà redistribués
    totalClients: number;           // total clients à redistribuer
}

export function BandeauInfo({
                                modeSemaine,
                                horizon,
                                jourActifDate,
                                clientsAnnulesCount,
                                totalNew,
                                totalClients,
                            }: BandeauInfoProps) {
    const pourcentage = totalClients > 0 ? Math.round((totalNew / totalClients) * 100) : 0;
    const tousPlaces  = totalClients > 0 && clientsAnnulesCount === 0;

    return (
        <div
            className="rounded-xl px-4 py-3 shrink-0 border"
            style={{ background: "#f0fdf4", borderColor: VERT_CLAIR }}
        >
            {/* Ligne principale */}
            <div className="flex items-center gap-2 text-xs">
        <span className="font-semibold" style={{ color: VERT }}>
          {modeSemaine
              ? `📅 Semaine — ${jourActifDate ?? ""}`
              : `⚡ Redistribution vers les tournées ${horizon}`}
        </span>

                {/* Compteur clients restants */}
                <span
                    className="font-bold px-2 py-0.5 rounded-full text-[11px]"
                    style={{
                        background: tousPlaces ? VERT : "#fff",
                        color:      tousPlaces ? "#fff" : VERT,
                        border:     `1px solid ${tousPlaces ? VERT : VERT_CLAIR}`,
                    }}
                >
          {tousPlaces ? "✓ Tous placés" : `${clientsAnnulesCount} restant${clientsAnnulesCount > 1 ? "s" : ""}`}
        </span>

                {!modeSemaine && (
                    <span
                        className="font-bold px-2 py-0.5 rounded text-white text-[11px]"
                        style={{ background: VERT }}
                    >
            {horizon}
          </span>
                )}

                <span className="ml-auto text-gray-400 text-[11px]">Glisser-déposer pour ajuster</span>
            </div>

            {/* Barre de progression — visible seulement si des clients ont été redistribués */}
            {totalClients > 0 && totalNew > 0 && (
                <div className="mt-2">
                    <div className="h-1.5 rounded-full bg-green-100 overflow-hidden">
                        <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{
                                width: `${pourcentage}%`,
                                background: tousPlaces ? VERT : VERT_MOYEN,
                            }}
                        />
                    </div>
                    <div className="flex justify-between mt-0.5">
            <span className="text-[10px]" style={{ color: VERT }}>
              {totalNew} redistribués
            </span>
                        <span className="text-[10px] text-gray-400">
              {totalClients} total
            </span>
                    </div>
                </div>
            )}
        </div>
    );
}