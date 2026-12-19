import * as React from "react"

import { cn } from "@/lib/utils"

export type TourneeStatus = "en_cours" | "non_collecte" | "terminee" | null | undefined


type TourneeStatusBadgeProps = {
  status: TourneeStatus
  className?: string
}

const statusStyles: Record<"en_cours" | "non_collecte" | "terminee", string> = {
  en_cours: "border-indigo-200 bg-indigo-50 text-indigo-700",
  non_collecte: "border-red-200 bg-red-50 text-red-700",
  terminee: "border-green-200 bg-green-50 text-green-700",
}
// On normalise les statuts pour éviter d'avoir à gérer des cas inattendus dans le composant
const statusLabels: Record<"en_cours" | "non_collecte" | "terminee", string> = {
  en_cours: "En cours",
  non_collecte: "Non collectee",
  terminee: "Terminee",
}

// Cette fonction permet de normaliser les statuts pour éviter d'avoir à gérer des cas inattendus dans le composant
function normalizeTourneeStatus(status: TourneeStatus): "en_cours" | "non_collecte" | "terminee" {
  if (status === "en_cours" || status === "non_collecte" || status === "terminee") {
    return status
  }

  return "non_collecte"
}

// Le composant affiche un badge avec une couleur et un label en fonction du statut de la tournée
export function TourneeStatusBadge({ status, className }: TourneeStatusBadgeProps) {
  const normalizedStatus = normalizeTourneeStatus(status)

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold",
        statusStyles[normalizedStatus],
        className,
      )}
    >
      {statusLabels[normalizedStatus]}
    </span>
  )
}
