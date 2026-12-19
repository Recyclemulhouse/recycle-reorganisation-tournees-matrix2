'use client'

import React, { useMemo, useState } from "react"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { BuildingStorefrontIcon, PencilSquareIcon } from "@heroicons/react/24/outline"
import { addWeeks, subWeeks, addDays, startOfWeek, format } from "date-fns"

import type { TourneeEntreprise, TourneeDef } from "@/app/lib/definition"
import { useTournee } from "@/app/contexte/tourneeContexte"
import { useTourneesEntreprise } from "@/app/contexte/tourneesEntrepriseContexte"
import { useClientData } from "@/app/contexte/clientDataContexte"

/**
 * Onglet « Logs » : planning hebdomadaire des tournées.
 */
export default function LogsTab() {
  const { getTourneeEntrepriseDuWeek } = useTourneesEntreprise()
  const { getClientById } = useClientData()
  const { getTourneeById } = useTournee()

  const [weekStart, setWeekStart] = useState<Date>(
    startOfWeek(new Date(), { weekStartsOn: 1 }),
  )
  const handlePrev = () => setWeekStart(subWeeks(weekStart, 1))
  const handleNext = () => setWeekStart(addWeeks(weekStart, 1))

  const weekDays = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)), [weekStart])
  const tourneeEntreprises = getTourneeEntrepriseDuWeek(weekDays)

  const grouped = useMemo(() => {
    return tourneeEntreprises.reduce<Record<string, TourneeEntreprise[]>>((acc, te) => {
      acc[te.tournee_id] = acc[te.tournee_id] || []
      acc[te.tournee_id].push(te)
      return acc
    }, {})
  }, [tourneeEntreprises])

  const sortedTournees = useMemo(() => {
    return Object.entries(grouped).sort(([a], [b]) => {
      const ta = getTourneeById(a)
      const tb = getTourneeById(b)
      if (!ta || !tb) return 0
      const dateCmp = new Date(ta.date).getTime() - new Date(tb.date).getTime()
      return dateCmp !== 0 ? dateCmp : ta.tournee_index - tb.tournee_index
    })
  }, [grouped, getTourneeById])

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between mb-4">
        <Button variant="secondary" onClick={handlePrev}>
          Semaine précédente
        </Button>
        <h2 className="text-xl font-bold">
          Semaine du {format(weekStart, "dd/MM/yyyy")} au {format(addDays(weekStart, 6), "dd/MM/yyyy")}
        </h2>
        <Button variant="secondary" onClick={handleNext}>
          Semaine suivante
        </Button>
      </div>

      {sortedTournees.length === 0 && (
        <Card>
          <CardContent className="flex justify-center py-12 text-muted-foreground">
            Aucune tournée trouvée pour cette semaine
          </CardContent>
        </Card>
      )}

      {sortedTournees.map(([tourneeId, teList]) => (
        <LogCard key={tourneeId} tourneeId={tourneeId} teList={teList} />
      ))}
    </div>
  )
}

/**
 * Carte détaillant une tournée et les entreprises associées.
 */
function LogCard({ tourneeId, teList }: { tourneeId: string; teList: TourneeEntreprise[] }) {
  const { getTourneeById } = useTournee()
  const { getClientById } = useClientData()

  const tournee = getTourneeById(tourneeId) as TourneeDef | undefined

  // Extraire le motif d'annulation depuis commentaire_gestionnaire
  const motifAnnulation = (() => {
    for (const te of teList) {
      const c = te.commentaire_gestionnaire
      if (c && c.startsWith('[ANNULATION')) {
        // Format : Intempéries
        const match = c.match(/^\[ANNULATION[^\]]*\]\s*(.+)$/)
        if (match) return match[1].trim()
        return c
      }
    }
    return null
  })()

  const estAnnulee = tournee?.statut_tournee === 'annulée'

  return (
    <Card className={`hover:shadow-md transition-shadow ${estAnnulee ? 'border-red-300' : ''}`}>
      <CardHeader className="pb-3 relative">
        <CardTitle className="flex items-center space-x-2 text-lg">
          <span>Tournée du {tournee ? format(tournee.date, "dd/MM/yyyy") : "-"}</span>
          {tournee && <Badge variant="outline">#{tournee.tournee_index}</Badge>}
          {estAnnulee && (
            <Badge className="bg-red-100 text-red-700 border-red-300">Annulée</Badge>
          )}
        </CardTitle>

        {tournee && (
          <CardDescription>Statut : {tournee.statut_tournee || "Non collecté"}</CardDescription>
        )}

        {/* Motif d'annulation — visible clairement */}
        {motifAnnulation && (
          <div className="mt-2 flex items-start gap-2 rounded-md border border-orange-200 bg-orange-50 px-3 py-2">
            <span className="text-orange-500 text-base mt-0.5">⚠️</span>
            <div>
              <p className="text-xs font-semibold text-orange-700">Motif d'annulation</p>
              <p className="text-sm text-orange-800">{motifAnnulation}</p>
            </div>
          </div>
        )}

        <PencilSquareIcon className="w-5 absolute top-4 right-4 cursor-pointer text-green-800" />
      </CardHeader>
      <CardContent className="space-y-2">
        {teList
          .slice()
          .sort((a, b) => a.tournee_entreprise_index - b.tournee_entreprise_index)
          .map((te) => {
            const client = getClientById(te.entreprise)
            return (
              <div key={te.entreprise + te.tournee_entreprise_index} className="flex items-center justify-between p-2 border rounded-md bg-white">
                <div className="space-y-0.5">
                  <p className="font-medium">{client?.raison_sociale || te.entreprise}</p>
                  <p className="text-sm text-muted-foreground">Statut : {te.statut_tournee_entreprise || "Non collecté"}</p>
                  <p className="text-sm text-muted-foreground">Début : {te.heure_debut_tournee_entreprise ? format(te.heure_debut_tournee_entreprise, "HH:mm") : "/"}</p>
                  <p className="text-sm text-muted-foreground">Fin : {te.heure_fin_tournee_entreprise ? format(te.heure_fin_tournee_entreprise, "HH:mm") : "/"}</p>
                </div>
                <BuildingStorefrontIcon className="w-6 text-green-800" />
              </div>
            )
          })}
      </CardContent>
    </Card>
  )
}
