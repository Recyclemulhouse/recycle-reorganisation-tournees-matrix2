'use client'

import React, { useMemo, useCallback, useState, useEffect } from "react"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { AlertTriangle, Calendar, CheckCircle, XCircle } from "lucide-react"
import { format } from "date-fns"

import type { IncidentNotification, TourneeEntreprise } from "@/app/lib/definition"
import { useTourneesEntreprise } from "@/app/contexte/tourneesEntrepriseContexte"
import { useClientData } from "@/app/contexte/clientDataContexte"
import CollectorSelector from "@/app/ui/dashboard/CollectorSelector"
import { fetchIncidentNotifications, fetchTourneeEntrepriseByCollecteur } from "@/app/lib/data"

import Search from "../search"
import { setIncidentArchived } from "@/app/lib/actionsTournees"

/**
 * Onglet « Incidents »
 * - Recherche client
 * - Tri du plus récent au plus ancien
 * - Archivage toggle (bool) → badge vert + désarchivage possible
 * - Checkbox « Afficher les archivés »
 */
export default function IncidentsTab() {
  const { tourneesEntreprise, setTourneesEntreprise } = useTourneesEntreprise()
  const { getClientById } = useClientData()

  const [searchTerm, setSearchTerm] = useState<string>("")
  const [showArchived, setShowArchived] = useState<boolean>(false)
  const [selectedCollectorId, setSelectedCollectorId] = useState<string>("")
  const [filteredTourneesEntreprise, setFilteredTourneesEntreprise] = useState<TourneeEntreprise[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [showNotifications, setShowNotifications] = useState(false)
  const [showSentNotifications, setShowSentNotifications] = useState(false)
  const [notifications, setNotifications] = useState<IncidentNotification[]>([])
  const [isLoadingNotifications, setIsLoadingNotifications] = useState(false)
  const [selectedTypes, setSelectedTypes] = useState<string[]>([])
  const [draftMessages, setDraftMessages] = useState<Record<string, string>>({})

  const typeOptions = [
    { value: 'deborde', label: 'Deborde' },
    { value: 'trop_lourd', label: 'Trop lourd' },
    { value: 'hyper_lourd', label: 'Hyper lourd' },
    { value: 'vide', label: 'Vide' },
    { value: 'etablissement_ferme', label: 'Etablissement ferme' },
  ]

  /** Messages par défaut adaptés au type d'incident — destinés au CLIENT */
  const MESSAGES_DEFAUT: Record<string, string> = {
    deborde: "Bonjour,\n\nLors de nos collectes dans votre établissement, nous avons constaté à plusieurs reprises que les seaux débordaient.\n\nNous pourrions adapter le nombre de seaux mis à votre disposition pour faciliter votre gestion des biodéchets.\n\nAuriez-vous un moment pour échanger par téléphone ou mail sur ce sujet ?\n\nCordialement,\nL'équipe Recycle",
    trop_lourd: "Bonjour,\n\nLors de nos collectes dans votre établissement, nous avons constaté à plusieurs reprises que les seaux étaient trop lourds. \n\nNous pourrions adapter le nombre de seaux mis à votre disposition afin de mieux répartir le poids et faciliter votre gestion.\n\nAuriez-vous un moment pour échanger par téléphone ou mail sur ce sujet ?\n\nCordialement,\nL'équipe Recycle",
    hyper_lourd: "Bonjour,\n\nLors de nos collectes dans votre établissement, nous avons constaté à plusieurs reprises que les seaux étaient excessivement lourds. Cette situation présente un risque pour la santé de notre collecteur.\n\nNous vous proposons d'adapter le nombre de seaux mis à votre disposition afin de mieux répartir le poids.\n\nPourriez-vous nous contacter rapidement pour que nous trouvions ensemble une solution ?\n\nCordialement,\nL'équipe Recycle",
    vide: "Bonjour,\n\nLors de nos passages dans votre établissement, nous avons constaté à plusieurs reprises que les seaux étaient vides. Afin d'optimiser nos tournées de collecte, nous souhaiterions faire le point avec vous sur vos besoins actuels.\n\nSerait-il possible d'échanger par téléphone ou mail pour adapter la fréquence de collecte si nécessaire ?\n\nCordialement,\nL'équipe Recycle",
    etablissement_ferme: "Bonjour,\n\nLors de nos passages dans votre établissement, nous avons constaté à plusieurs reprises que celui-ci était fermé aux horaires de collecte prévus. Ces passages sans collecte perturbent l'organisation de nos tournées.\n\nPourriez-vous nous communiquer vos horaires d'ouverture actualisés afin que nous puissions adapter notre planning en conséquence ?\n\nCordialement,\nL'équipe Recycle",
  };

  /* -------- Chargement des données par collecteur -------- */
  useEffect(() => {
    const loadCollectorData = async () => {
      if (!selectedCollectorId) {
        setFilteredTourneesEntreprise(tourneesEntreprise);
        return;
      }

      setIsLoading(true);
      try {
        const tourneesEntrepriseData = await fetchTourneeEntrepriseByCollecteur(selectedCollectorId);
        setFilteredTourneesEntreprise(tourneesEntrepriseData);
      } catch (error) {
        console.error('Erreur lors du chargement des incidents du collecteur:', error);
        setFilteredTourneesEntreprise([]);
      } finally {
        setIsLoading(false);
      }
    };

    loadCollectorData();
  }, [selectedCollectorId, tourneesEntreprise]);

  const filteredNotifications = useMemo(() => {
    if (!showNotifications) return []
    return notifications
        .filter((n) => n.notify_error !== 'Email facturation manquant')
        .filter((n) => (showSentNotifications ? n.notify_status === 'envoye' : n.notify_status === 'en_attente'))
        .filter((n) => {
          if (selectedTypes.length === 0) return true
          return selectedTypes.includes(n.type)
        })
  }, [notifications, showNotifications, showSentNotifications, selectedTypes])

  const toggleType = (value: string) => {
    setSelectedTypes((prev) => (prev[0] === value ? [] : [value]))
  }

  const loadNotifications = async () => {
    setIsLoadingNotifications(true)
    try {
      const data = await fetchIncidentNotifications()
      setNotifications(data)
    } catch (error) {
      console.error('Erreur lors du chargement des notifications:', error)
      setNotifications([])
    } finally {
      setIsLoadingNotifications(false)
    }
  }

  useEffect(() => {
    if (showNotifications) {
      loadNotifications()
    }
  }, [showNotifications])

  useEffect(() => {
    setDraftMessages((prev) => {
      const next = { ...prev }
      notifications.forEach((n) => {
        if (!next[n.id]) {
          next[n.id] = MESSAGES_DEFAUT[n.type] || MESSAGES_DEFAUT["trop_lourd"]
        }
      })
      return next
    })
  }, [notifications])

  const handleApprove = async (incidentId: string) => {
    try {
      const res = await fetch('/api/incidents/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ incidentId, message: draftMessages[incidentId] || '' }),
      })

      if (!res.ok) {
        throw new Error('Echec lors de la validation')
      }

      await loadNotifications()
    } catch (error) {
      console.error('Erreur lors de la validation:', error)
    }
  }

  /** Tous les incidents enrichis */
  const incidentsAll = useMemo(() => {
    return filteredTourneesEntreprise
        .filter((te) => te.commentaire_collecteur?.trim())
        .map((te, i) => ({
          key: `${te.tournee_id}-${te.entreprise}-${i}`,
          tourneeEntreprise: te,
          datetime: te.heure_debut_tournee_entreprise || te.date,
          clientName: getClientById(te.entreprise)?.raison_sociale || te.entreprise,
          archived: !!te.incident_archived,
        }))
  }, [filteredTourneesEntreprise, getClientById])

  /** Filtrage (archived + search) + tri */
  const incidents = useMemo(() => {
    let data = showArchived ? incidentsAll : incidentsAll.filter((i) => !i.archived)

    const term = searchTerm.trim().toLowerCase()
    if (term) {
      data = data.filter(
          (i) =>
              i.clientName.toLowerCase().includes(term) ||
              i.tourneeEntreprise.entreprise.toLowerCase().includes(term),
      )
    }

    return data.sort((a, b) => new Date(b.datetime).getTime() - new Date(a.datetime).getTime())
  }, [incidentsAll, searchTerm, showArchived])

  /** Toggle archive */
  const toggleArchive = useCallback(
      async (te: TourneeEntreprise) => {
        const newState = !te.incident_archived
        await setIncidentArchived(te.tournee_id, te.entreprise, newState)
        setTourneesEntreprise((prev) =>
            prev.map((old) =>
                old.tournee_id === te.tournee_id && old.entreprise === te.entreprise
                    ? { ...old, incident_archived: newState }
                    : old,
            ),
        )
      },
      [setTourneesEntreprise],
  )

  return (
      <div className="space-y-4">
        {/* Sélecteur de collecteur */}
        <div className="p-4 bg-gray-50 rounded-lg">
          <CollectorSelector
              selectedCollectorId={selectedCollectorId}
              onCollectorChange={setSelectedCollectorId}
              showAllOption={true}
          />
          {isLoading && (
              <div className="mt-2 text-sm text-gray-600">
                Chargement des incidents du collecteur...
              </div>
          )}
        </div>

        {/* Barre de recherche + toggles */}
        <div className="flex flex-col gap-2 md:flex-row md:items-center md:gap-4">
          <Search placeholder="Trouver un client..." onSearch={setSearchTerm} />
          <label className="flex items-center space-x-2 text-sm font-medium text-muted-foreground">
            <Checkbox checked={showArchived} onCheckedChange={(v) => setShowArchived(Boolean(v))} />
            <span>Afficher les archivés</span>
          </label>
          <label className="flex items-center space-x-2 text-sm font-medium text-muted-foreground">
            <Checkbox checked={showNotifications} onCheckedChange={(v) => setShowNotifications(Boolean(v))} />
            <span>Afficher notifications</span>
          </label>
          {showNotifications && (
              <label className="flex items-center space-x-2 text-sm font-medium text-muted-foreground">
                <Checkbox checked={showSentNotifications} onCheckedChange={(v) => setShowSentNotifications(Boolean(v))} />
                <span>Afficher envoyées</span>
              </label>
          )}
        </div>

        {showNotifications && (
            <div className="flex flex-wrap gap-3">
              {typeOptions.map((option) => (
                  <label key={option.value} className="flex items-center space-x-2 text-sm font-medium text-muted-foreground">
                    <Checkbox
                        checked={selectedTypes.includes(option.value)}
                        onCheckedChange={() => toggleType(option.value)}
                    />
                    <span>{option.label}</span>
                  </label>
              ))}
            </div>
        )}

        {showNotifications && (
            <Card>
              <CardHeader>
                <CardTitle>Notifications incident</CardTitle>
                <CardDescription>Validation manuelle avant envoi d&apos;email</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {isLoadingNotifications && (
                    <div className="text-sm text-muted-foreground">Chargement des notifications...</div>
                )}
                {!isLoadingNotifications && filteredNotifications.length === 0 && (
                    <div className="text-sm text-muted-foreground">Aucune notification</div>
                )}
                {filteredNotifications.map((n) => (
                    <div key={n.id} className="flex items-center justify-between gap-4 rounded-md border p-3">
                      <div className="space-y-1">
                        <p className="font-medium">{n.raison_sociale}</p>
                        <p className="text-sm text-muted-foreground">Type: {n.type}</p>
                        <p className="text-sm text-muted-foreground">Statut: {n.notify_status || 'N/A'}</p>
                        {n.notify_error && (
                            <p className="text-sm text-red-600">Erreur: {n.notify_error}</p>
                        )}
                        {n.notify_log_message && (
                            <p className="text-sm text-muted-foreground">Log: {n.notify_log_message}</p>
                        )}
                        <p className="text-xs text-muted-foreground">
                          Collecteur {n.collecteur_name || 'inconnu'} a signalé l&apos;entreprise {n.raison_sociale} pour incident {n.type}.
                        </p>
                        {n.notify_status === 'en_attente' && (
                            <div className="pt-2">
                              <label className="block text-xs font-medium text-muted-foreground">Message email</label>
                              <textarea
                                  className="mt-1 w-full rounded-md border px-2 py-1 text-sm"
                                  rows={8}
                                  value={draftMessages[n.id] || ''}
                                  onChange={(e) =>
                                      setDraftMessages((prev) => ({ ...prev, [n.id]: e.target.value }))
                                  }
                              />
                            </div>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        {n.notify_status === 'en_attente' ? (
                            <Button size="sm" onClick={() => handleApprove(n.id)}>
                              Envoyer email
                            </Button>
                        ) : (
                            <Badge variant="outline">Envoyé</Badge>
                        )}
                      </div>
                    </div>
                ))}
              </CardContent>
            </Card>
        )}

        {/* Aucun incident */}
        {incidents.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12">
                <AlertTriangle className="h-12 w-12 text-muted-foreground mb-4" />
                <h3 className="text-lg font-semibold mb-2">Aucun incident</h3>
                <p className="text-muted-foreground text-center">
                  {searchTerm
                      ? "Aucun incident pour cette recherche."
                      : showArchived
                          ? "Aucun incident enregistré."
                          : "Aucun incident non archivé."}
                </p>
              </CardContent>
            </Card>
        ) : (
            incidents.map((i) => <IncidentCard key={i.key} incident={i} toggle={toggleArchive} />)
        )}
      </div>
  )
}

/** Carte d'incident */
function IncidentCard({
                        incident,
                        toggle,
                      }: {
  incident: {
    tourneeEntreprise: TourneeEntreprise
    datetime: Date
    clientName: string
    archived: boolean
  }
  toggle: (te: TourneeEntreprise) => void
}) {
  const { tourneeEntreprise: te, datetime, clientName, archived } = incident

  return (
      <Card className="hover:shadow-md transition-shadow">
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <CardTitle className="text-lg flex items-center space-x-2">
                <span>{clientName}</span>
              </CardTitle>
              <CardDescription className="text-sm whitespace-pre-wrap">
                {te.commentaire_collecteur}
              </CardDescription>
            </div>
            <Badge
                className={`flex items-center space-x-1 ${archived ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}`}
            >
              {archived ? <CheckCircle className="h-3 w-3 mr-1" /> : <AlertTriangle className="h-3 w-3 mr-1" />}
              <span>{archived ? "Archivé" : "Ouvert"}</span>
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="flex items-center space-x-2 text-sm text-muted-foreground">
            <Calendar className="h-4 w-4" /> <span>{format(datetime, "dd/MM/yyyy HH:mm")}</span>
          </div>
          <div className="flex justify-end mt-4">
            <Button size="sm" variant="secondary" onClick={() => toggle(te)}>
              {archived ? (
                  <>
                    <XCircle className="h-4 w-4 mr-2" /> Désarchiver
                  </>
              ) : (
                  <>
                    <CheckCircle className="h-4 w-4 mr-2" /> Archiver
                  </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
  )
}