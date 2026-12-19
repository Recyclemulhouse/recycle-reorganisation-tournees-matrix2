"use client";

const VERT        = "#166534";
const VERT_CLAIR  = "#dcfce7";
const GRIS_BORDER = "#e5e7eb";

interface JourSemaine {
    date: string;
    label: string;
}

interface NavigateurSemaineProps {
    weekDates: JourSemaine[];
    jourActif: string;
    onJourChange: (date: string) => void;
    newParJour: Record<string, number>;
    isLoading?: boolean;
}

export function NavigateurSemaine({
                                      weekDates,
                                      jourActif,
                                      onJourChange,
                                      newParJour,
                                      isLoading = false,
                                  }: NavigateurSemaineProps) {
    if (weekDates.length === 0) return null;

    return (
        <div className="flex gap-2 w-full">
            {weekDates.map(({ date, label }) => {
                const actif = date === jourActif;
                const nbNew = newParJour[date] ?? 0;
                const vide  = nbNew === 0 && !actif;

                return (
                    <button
                        key={date}
                        onClick={() => onJourChange(date)}
                        disabled={isLoading}
                        className="flex-1 flex flex-col items-center py-3 px-2 rounded-xl border font-semibold transition-all disabled:opacity-40"
                        style={{
                            background:  actif ? VERT : vide ? "#f9fafb" : "#fff",
                            borderColor: actif ? VERT : GRIS_BORDER,
                            color:       actif ? "#fff" : vide ? "#9ca3af" : "#374151",
                            boxShadow:   actif ? "0 2px 8px rgba(22,101,52,0.2)" : "none",
                            opacity:     isLoading && !actif ? 0.5 : 1,
                        }}
                    >
                        <span className="text-sm">{label}</span>
                        {nbNew > 0 ? (
                            <span
                                className="mt-1 text-[11px] font-bold px-2 py-0.5 rounded-full"
                                style={{
                                    background: actif ? "rgba(255,255,255,0.25)" : VERT_CLAIR,
                                    color:      actif ? "#fff" : VERT,
                                }}
                            >
                                +{nbNew} new
                            </span>
                        ) : (
                            <span className="mt-1 text-[10px] opacity-30">—</span>
                        )}
                    </button>
                );
            })}
        </div>
    );
}