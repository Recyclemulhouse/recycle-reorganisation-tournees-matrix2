"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const VERT        = "#166534";
const VERT_CLAIR  = "#dcfce7";
const GRIS_BORDER = "#e5e7eb";
const ROUGE       = "#dc2626";
const ROUGE_CLAIR = "#fee2e2";

interface TourneeAnnulee {
    id: string;
    date: string;
    dateAffichage: string;
    collecteurNom: string;
    nbClients: number;
    label: string;
}

interface NavigateurTourneesProps {
    tourneeActiveId: string;
}

export function NavigateurTournees({ tourneeActiveId }: NavigateurTourneesProps) {
    const router = useRouter();
    const [tournees, setTournees] = useState<TourneeAnnulee[]>([]);
    const [loading, setLoading]   = useState(true);

    useEffect(() => {
        const charger = async () => {
            try {
                const res  = await fetch("/api/redistribution/tournees-annulees?jours=14");
                const data = await res.json();
                if (data.success) setTournees(data.tournees ?? []);
            } catch {
                // silencieux — la nav est optionnelle
            } finally {
                setLoading(false);
            }
        };
        charger();
    }, []);

    if (loading || tournees.length <= 1) return null;

    return (
        <div className="flex items-center gap-1.5 flex-wrap">
      <span className="text-[10px] text-gray-400 font-semibold uppercase tracking-widest shrink-0">
        Annulées :
      </span>
            {tournees.map((t) => {
                const active = t.id === tourneeActiveId;
                // Prénom seulement pour garder les chips courtes
                const prenom = t.collecteurNom.split(" ")[0];
                return (
                    <button
                        key={t.id}
                        onClick={() => router.push(`/redistribution?tournee_id=${t.id}`)}
                        className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all border"
                        style={{
                            background:   active ? ROUGE       : "#fff",
                            borderColor:  active ? ROUGE       : GRIS_BORDER,
                            color:        active ? "#fff"      : "#374151",
                            boxShadow:    active ? "0 1px 4px #dc262630" : "none",
                        }}
                        title={`${t.collecteurNom} — ${t.dateAffichage} — ${t.nbClients} client(s)`}
                    >
            <span
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ background: active ? "#fff" : ROUGE }}
            />
                        {prenom} · {t.dateAffichage}
                        {t.nbClients > 0 && (
                            <span
                                className="ml-0.5 text-[9px] px-1 py-0.5 rounded-full font-bold"
                                style={{
                                    background: active ? "rgba(255,255,255,0.25)" : ROUGE_CLAIR,
                                    color:      active ? "#fff" : ROUGE,
                                }}
                            >
                {t.nbClients}
              </span>
                        )}
                    </button>
                );
            })}
        </div>
    );
}