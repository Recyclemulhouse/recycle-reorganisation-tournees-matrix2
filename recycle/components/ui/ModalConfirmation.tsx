// components/ui/ModalConfirmation.tsx
"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

interface ModalConfirmationProps {
  ouvert: boolean;
  titre: string;
  description?: string;
  labelConfirmer?: string;
  labelAnnuler?: string;
  variante?: "danger" | "success" | "default";
  onConfirmer: () => void;
  onAnnuler: () => void;
}

const VARIANTES = {
  default: {
    iconeBg:    "#f1f5f9",
    icone:      "❓",
    btnBg:      "#0f172a",
    btnColor:   "#fff",
    btnHover:   "#1e293b",
  },
  success: {
    iconeBg:    "#dcfce7",
    icone:      "✅",
    btnBg:      "#166534",
    btnColor:   "#fff",
    btnHover:   "#14532d",
  },
  danger: {
    iconeBg:    "#fee2e2",
    icone:      "⚠️",
    btnBg:      "#dc2626",
    btnColor:   "#fff",
    btnHover:   "#b91c1c",
  },
};

export function ModalConfirmation({
  ouvert,
  titre,
  description,
  labelConfirmer = "Confirmer",
  labelAnnuler   = "Annuler",
  variante       = "default",
  onConfirmer,
  onAnnuler,
}: ModalConfirmationProps) {
  // Fermer avec Escape
  useEffect(() => {
    if (!ouvert) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onAnnuler();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [ouvert, onAnnuler]);

  if (!ouvert) return null;

  const style = VARIANTES[variante];

  return (
    <>
      {/* Overlay */}
      <div
        className="fixed inset-0 z-40 bg-black/30 backdrop-blur-sm animate-in fade-in duration-200"
        onClick={onAnnuler}
      />

      {/* Modale */}
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div
          className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-6 animate-in zoom-in-95 duration-200"
          style={{ border: "1px solid #e5e7eb" }}
          onClick={(e) => e.stopPropagation()}
        >


          {/* Titre */}
          <h2 className="text-base font-bold text-gray-800 text-center mb-2">
            {titre}
          </h2>

          {/* Description */}
          {description && (
            <p className="text-sm text-gray-500 text-center leading-relaxed mb-6">
              {description}
            </p>
          )}

          {/* Boutons */}
          <div className="flex gap-3 mt-4">
            <Button
              variant="outline"
              className="flex-1 text-sm"
              onClick={onAnnuler}
            >
              {labelAnnuler}
            </Button>
            <Button
              className="flex-1 text-sm hover:opacity-90 transition-all"
              style={{ background: style.btnBg, color: style.btnColor }}
              onClick={onConfirmer}
            >
              {labelConfirmer}
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}
