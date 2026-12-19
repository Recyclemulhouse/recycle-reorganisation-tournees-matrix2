"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";

const VERT        = "#166534";
const VERT_CLAIR  = "#dcfce7";
const GRIS_FOND   = "#f9fafb";
const GRIS_BORDER = "#e5e7eb";

interface EcranValidationProps {
    onReset: () => void;
}

export function EcranValidation({ onReset }: EcranValidationProps) {
    return (
        <div className="flex-1 flex items-center justify-center min-h-screen" style={{ background: GRIS_FOND }}>
            <div className="text-center max-w-sm bg-white rounded-2xl p-10 shadow-sm border" style={{ borderColor: GRIS_BORDER }}>
                <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-5" style={{ background: VERT_CLAIR }}>
                    <svg className="w-8 h-8" style={{ color: VERT }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                    </svg>
                </div>
                <h2 className="text-lg font-bold mb-2" style={{ color: VERT }}>Redistribution validée</h2>
                <p className="text-sm text-gray-500 mb-6 leading-relaxed">
                    Les nouveaux itinéraires ont été transmis aux collecteurs.
                </p>
                <div className="flex flex-col gap-2">
                    <Button onClick={onReset} className="hover:opacity-90" style={{ background: VERT, color: "#fff" }}>
                        ↺ Nouvelle redistribution
                    </Button>
                    <Link href="/dashboard" className="text-xs text-gray-400 hover:text-gray-600 transition-colors text-center mt-1">
                        ← Retour au planning
                    </Link>
                </div>
            </div>
        </div>
    );
}