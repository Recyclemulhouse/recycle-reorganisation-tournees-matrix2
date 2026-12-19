import * as React from "react"
import { InboxIcon } from "@heroicons/react/24/outline"

import { cn } from "@/lib/utils"

type EmptyListStateProps = {
  title?: string
  description?: string
  className?: string
  icon?: React.ReactNode
}

// Composant réutilisable pour afficher un état de liste vide avec un titre, une description et une icône personnalisable 
export function EmptyListState({
  title = "Liste vide",
  description = "Aucun element a afficher pour le moment.",
  className,
  icon,
}: EmptyListStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 px-6 py-10 text-center",
        className,
      )}
    >
      <div className="mb-3 rounded-full bg-white p-2 text-slate-500 shadow-sm">
        {icon ?? <InboxIcon className="h-6 w-6" aria-hidden="true" />}
      </div>

      <p className="text-sm font-semibold text-slate-800">{title}</p>
      <p className="mt-1 text-sm text-slate-500">{description}</p>
    </div>
  )
}
