"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import type { Tournee } from "@/app/ui/map/clientMaps";

const ClientMaps = dynamic(() => import("@/app/ui/map/clientMaps"), { ssr: false });

const DEPOT = { lat: 47.7467, lng: 7.3389, name: "Dépôt Recycle" };
const VERT  = "#166534";

interface CarteLeafletProps {
    tournees: Tournee[];
}

export function CarteLeaflet({ tournees }: CarteLeafletProps) {
    const [expanded, setExpanded] = useState(false);

    return (
        <div
            className="shrink-0 rounded-xl overflow-hidden border shadow-inner transition-all duration-300 relative"
            style={{ height: expanded ? 480 : 200 }}
        >
            {/* Bouton agrandir/réduire */}
            <button
                onClick={() => setExpanded((v) => !v)}
                className="absolute top-2 right-2 z-[1000] flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold shadow transition-opacity hover:opacity-90"
                style={{ background: VERT, color: "#fff" }}
                title={expanded ? "Réduire la carte" : "Agrandir la carte"}
            >
                {expanded ? "↙ Réduire" : "↗ Agrandir"}
            </button>

            {tournees.length > 0 ? (
                <ClientMaps
                    depot={DEPOT}
                    tournees={tournees}
                    showNames={true}
                    showBuckets={false}
                />
            ) : (
                <div className="w-full h-full flex items-center justify-center bg-gray-50 text-xs text-gray-400 italic">
                    La carte s'affichera après la proposition
                </div>
            )}
        </div>
    );
}