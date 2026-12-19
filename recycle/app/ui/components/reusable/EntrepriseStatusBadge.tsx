import * as React from "react"

import { cn } from "@/lib/utils"

export type EntrepriseStatus = "ouverte" | "fermee" | "non_collectee" | null | undefined

type EntrepriseStatusBadgeProps = {
  status: EntrepriseStatus
  className?: string
}

const statusStyles: Record<"ouverte" | "fermee" | "non_collectee", string> = {
  ouverte: "border-emerald-200 bg-emerald-50 text-emerald-700",
  fermee: "border-gray-300 bg-gray-100 text-gray-700",
  non_collectee: "border-red-200 bg-red-50 text-red-700",
}

const statusLabels: Record<"ouverte" | "fermee" | "non_collectee", string> = {
  ouverte: "Ouverte",
  fermee: "Fermee",
  non_collectee: "Non collectee",
}

function normalizeEntrepriseStatus(status: EntrepriseStatus): "ouverte" | "fermee" | "non_collectee" {
  if (status === "ouverte" || status === "fermee" || status === "non_collectee") {
    return status
  }

  return "non_collectee"
}

export function EntrepriseStatusBadge({ status, className }: EntrepriseStatusBadgeProps) {
  const normalizedStatus = normalizeEntrepriseStatus(status)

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
