"use client";

import { ClockIcon, MapPinIcon } from "@heroicons/react/24/outline";

import {
    DndContext,
    DragEndEvent,
    DragOverEvent,
    DragOverlay,
    DragStartEvent,
    PointerSensor,
    useSensor,
    useSensors,
    closestCorners,
    useDroppable,
} from "@dnd-kit/core";
import {
    SortableContext,
    useSortable,
    verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useState, useEffect } from "react";
import type { Client, TourneeDisponible, ClientsParTournee } from "@/types/redistribution";
import type { ResultatPE } from "@/lib/redistribution/types";
import { VehicleLoadGauge } from "@/app/ui/components/reusable/VehicleLoadGauge";

const VERT        = "#166534";
const VERT_MOYEN  = "#16a34a";
const VERT_CLAIR  = "#dcfce7";
const BLEU        = "#0369a1";
const BLEU_CLAIR  = "#e0f2fe";
const ROUGE       = "#b91c1c";
const ROUGE_CLAIR = "#fee2e2";
const GRIS_BORDER = "#e5e7eb";
const COULEURS    = ["#2563eb", "#16a34a", "#7c3aed", "#ea580c", "#dc2626", "#0891b2"];

interface TableauKanbanProps {
    tourneesDisponibles: TourneeDisponible[];
    clientsParTournee: ClientsParTournee;
    peParTournee?: Record<string, ResultatPE | undefined>;
    dureeParTournee?: Record<string, number>;
    distanceParTournee?: Record<string, number>;
    onReorder: (tourneeId: string, sourceIndex: number, destinationIndex: number) => void;
    onMoveBetween: (client: Client, sourceId: string, destinationId: string, destinationIndex: number) => void | Promise<void>;
    onAssignVehicule?: (tourneeId: string, vehiculeId: number | null, vehiculeNom: string, capacite: number) => void;
}

function ClientCard({ client, index }: { client: Client; index: number }) {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
        useSortable({ id: client.id });

    const isNew        = client.isNew;
    const irrealisable = client.statutPE === "IRREALISABLE";

    const cardStyle = irrealisable
        ? { background: "#fef2f2", border: "1.5px solid #fca5a5" }
        : isNew
            ? { background: BLEU_CLAIR, border: `1.5px solid #7dd3fc` }
            : { background: "#fafafa", border: `1px solid ${GRIS_BORDER}` };

    return (
        <div
            ref={setNodeRef}
            {...attributes}
            {...listeners}
            className="flex items-center gap-2 rounded-lg px-2.5 py-2 cursor-grab active:cursor-grabbing select-none text-xs transition-shadow"
            style={{
                ...cardStyle,
                opacity:   isDragging ? 0.35 : 1,
                transform: CSS.Transform.toString(transform),
                transition,
                boxShadow: isDragging ? "none" : isNew ? "0 1px 3px rgba(3,105,161,0.12)" : "none",
            }}
        >
            <span className="text-[10px] font-mono w-4 shrink-0 text-center" style={{ color: isNew ? BLEU : "#9ca3af" }}>
                {index + 1}
            </span>
            {irrealisable && (
                <span
                    className="shrink-0 text-[11px]"
                    title={`Hors créneau d'ouverture (marge: ${client.margeSecondes ?? 0}s)`}
                >
                    ⛔
                </span>
            )}
            <span
                className="flex-1 truncate"
                style={{ fontWeight: isNew ? 600 : 400, color: irrealisable ? ROUGE : isNew ? BLEU : "#6b7280" }}
            >
                {client.nom}
            </span>
            {isNew && (
                <span className="text-[9px] px-1.5 py-0.5 rounded-full font-bold shrink-0" style={{ background: BLEU, color: "#fff" }}>
                    NEW
                </span>
            )}
            <span className="font-mono shrink-0 text-[11px]" style={{ color: isNew ? BLEU : "#9ca3af" }}>
                {client.seaux}🪣
            </span>
        </div>
    );
}

function ClientOverlay({ client }: { client: Client }) {
    const isNew = client.isNew;
    return (
        <div
            className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs shadow-xl"
            style={{
                background: isNew ? BLEU_CLAIR : "#fff",
                border: isNew ? `1.5px solid #7dd3fc` : `1px solid ${GRIS_BORDER}`,
                width: 230, opacity: 0.95, transform: "rotate(2deg)",
            }}
        >
            <span className="flex-1 truncate font-semibold" style={{ color: isNew ? BLEU : "#374151" }}>{client.nom}</span>
            <span className="text-[11px]" style={{ color: isNew ? BLEU : "#9ca3af" }}>{client.seaux}🪣</span>
        </div>
    );
}

function ColonneTournee({
                            tournee, index, clients, peResultat, activeClient, overId, duree, distance,
                            vehicules, onAssignVehicule,
                        }: {
    tournee: TourneeDisponible;
    index: number;
    clients: Client[];
    peResultat?: ResultatPE;
    activeClient: Client | null;
    overId: string | null;
    duree?: number;
    distance?: number;
    vehicules: { id: number; nom: string; capacite: number }[];
    onAssignVehicule?: (tourneeId: string, vehiculeId: number | null, vehiculeNom: string, capacite: number) => void;
}) {
    const { setNodeRef: setDropRef, isOver: isOverColumn } = useDroppable({ id: tournee.id });

    // ✅ FIX DnD libre : on utilise l'ordre du state directement, pas de tri forcé
    const clientsNew = clients.filter((c) => c.isNew);
    const seauxNew   = clientsNew.reduce((s, c) => s + c.seaux, 0);
    const restant    = tournee.capaciteRestante - seauxNew;
    const couleur    = COULEURS[index % COULEURS.length];

    const isOver           = isOverColumn || (overId !== null && clients.some((c) => c.id === overId));
    const tropPlein        = isOver && activeClient !== null && activeClient.seaux > restant;
    const tourneeBloquee   = peResultat?.statut === "IRREALISABLE";
    const nbArretsARisque  = peResultat?.arretsARisque.length ?? 0;

    const seauxHistoricosReales = clients
        .filter((c) => !c.isNew)
        .reduce((sum, c) => sum + c.seaux, 0);

    return (
        <div
            ref={setDropRef}
            className="flex flex-col flex-1 min-w-48 max-w-96 rounded-xl border bg-white shadow-sm overflow-hidden transition-all duration-150"
            style={{
                borderColor: tropPlein ? "#dc2626" : isOver ? VERT_MOYEN : tourneeBloquee ? "#fca5a5" : GRIS_BORDER,
                borderWidth: isOver ? 2 : 1,
                background:  tropPlein ? "#fef2f2" : isOver ? "#f0fdf4" : "#fff",
            }}
        >
            <div className="px-3 py-2.5 border-b" style={{ borderColor: GRIS_BORDER, borderLeft: `4px solid ${couleur}` }}>
                <div className="flex items-center gap-1.5">
                    <span className="font-semibold text-xs flex-1 truncate" style={{ color: VERT }}>
                        {tournee.collecteurNom || `Tournée ${index + 1}`}
                    </span>
                    {isOver && (
                        <span
                            className="text-[10px] px-1.5 py-0.5 rounded-full font-bold animate-pulse shrink-0"
                            style={{ background: tropPlein ? "#fee2e2" : VERT_CLAIR, color: tropPlein ? "#dc2626" : VERT_MOYEN }}
                        >
                            {tropPlein ? "⛔ plein" : "+ok"}
                        </span>
                    )}
                    {tourneeBloquee && !isOver && (
                        <span
                            className="text-[10px] px-1.5 py-0.5 rounded-full font-bold shrink-0"
                            style={{ background: ROUGE_CLAIR, color: ROUGE }}
                            title={`${nbArretsARisque} arrêt(s) hors créneau d'ouverture`}
                        >
                            ⛔ PE
                        </span>
                    )}
                    {clientsNew.length > 0 && !isOver && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full font-bold shrink-0" style={{ background: BLEU_CLAIR, color: BLEU }}>
                            +{clientsNew.length} new
                        </span>
                    )}
                </div>
                <div className="flex items-center gap-1 mt-0.5 text-[10px] text-gray-400">
                    <span>{tournee.vehiculeNom || "Véhicule"} · {tournee.date.split("-").reverse().join("/")}</span>
                </div>

                <VehicleLoadGauge
                    usedBuckets={seauxHistoricosReales}
                    capacityBuckets={tournee.capaciteVehicule}
                    newBuckets={seauxNew}
                    className="mt-1.5"
                />

                {/* Durée et distance estimées */}
                {(!!duree || !!distance) && (
                    <div className="flex items-center gap-3 mt-1.5">
                        {!!duree && (
                            <span className="flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-md"
                                  style={{ background: '#f0fdf4', color: VERT }}>
                                <ClockIcon className="w-3 h-3" />
                                {Math.floor(duree / 60) > 0 ? `${Math.floor(duree / 60)}h${(duree % 60) > 0 ? (duree % 60).toString().padStart(2, '0') : ''}` : `${duree}min`}
                            </span>
                        )}
                        {!!distance && (
                            <span className="flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-md"
                                  style={{ background: '#f0f9ff', color: '#0369a1' }}>
                                <MapPinIcon className="w-3 h-3" />
                                {distance} km
                            </span>
                        )}
                    </div>
                )}
            </div>

            {/* ✅ FIX DnD libre : items dans l'ordre du state, sans séparation historique/new */}
            <SortableContext id={tournee.id} items={clients.map((c) => c.id)} strategy={verticalListSortingStrategy}>
                <div className="flex-1 overflow-y-auto p-2 space-y-1 min-h-[80px]">
                    {clients.length === 0 ? (
                        <div className="text-[10px] text-gray-300 italic text-center py-6 border-2 border-dashed rounded-lg" style={{ borderColor: GRIS_BORDER }}>
                            Déposer des clients ici
                        </div>
                    ) : (
                        clients.map((client, i) => (
                            <ClientCard key={client.id} client={client} index={i} />
                        ))
                    )}
                </div>
            </SortableContext>
        </div>
    );
}

export function TableauKanban({
                                  tourneesDisponibles, clientsParTournee, peParTournee, dureeParTournee, distanceParTournee, onReorder, onMoveBetween, onAssignVehicule,
                              }: TableauKanbanProps) {
    const [activeClient, setActiveClient] = useState<Client | null>(null);
    const [overId, setOverId]             = useState<string | null>(null);
    const [vehicules, setVehicules]       = useState<{ id: number; nom: string; capacite: number }[]>([]);

    useEffect(() => {
        fetch('/api/planning-redistribution/vehicules')
            .then(r => r.json())
            .then(data => {
                if (data.success) {
                    setVehicules(data.vehicules);
                }
            })
            .catch(err => console.error("Error loading vehicles", err));
    }, []);

    const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

    const findTourneeId = (id: string): string | null => {
        for (const [tid, clients] of Object.entries(clientsParTournee)) {
            if (clients.find((c) => c.id === id)) return tid;
        }
        return null;
    };

    const handleDragStart = (event: DragStartEvent) => {
        const clientId  = String(event.active.id);
        const tourneeId = findTourneeId(clientId);
        if (!tourneeId) return;
        setActiveClient(clientsParTournee[tourneeId]?.find((c) => c.id === clientId) ?? null);
    };

    const handleDragOver = (event: DragOverEvent) => {
        setOverId(event.over ? String(event.over.id) : null);
    };

    const handleDragEnd = (event: DragEndEvent) => {
        setActiveClient(null);
        setOverId(null);
        const { active, over } = event;
        if (!over) return;

        const activeId  = String(active.id);
        const overIdStr = String(over.id);
        const sourceTid = findTourneeId(activeId);
        if (!sourceTid) return;

        let destTid: string;
        let destIndex: number;

        const isColumn = tourneesDisponibles.some((t) => t.id === overIdStr);
        if (isColumn) {
            destTid   = overIdStr;
            destIndex = clientsParTournee[destTid]?.length ?? 0;
        } else {
            const tid = findTourneeId(overIdStr);
            if (!tid) return;
            destTid   = tid;
            // ✅ FIX : index basé sur l'ordre réel du state (pas l'ordre trié)
            destIndex = (clientsParTournee[destTid] ?? []).findIndex((c) => c.id === overIdStr);
        }

        if (sourceTid === destTid) {
            // ✅ FIX : sourceIndex basé sur l'ordre réel du state
            const sourceIndex = (clientsParTournee[sourceTid] ?? []).findIndex((c) => c.id === activeId);
            if (sourceIndex === destIndex) return;
            onReorder(sourceTid, sourceIndex, destIndex);
        } else {
            const client = clientsParTournee[sourceTid].find((c) => c.id === activeId);
            if (!client) return;
            onMoveBetween(client, sourceTid, destTid, destIndex);
        }
    };

    return (
        <DndContext
            sensors={sensors}
            collisionDetection={closestCorners}
            onDragStart={handleDragStart}
            onDragOver={handleDragOver}
            onDragEnd={handleDragEnd}
        >
            <div className="flex gap-3 h-full">
                {tourneesDisponibles.map((tournee, index) => (
                    <ColonneTournee
                        key={tournee.id}
                        tournee={tournee}
                        index={index}
                        clients={clientsParTournee[tournee.id] ?? []}
                        peResultat={peParTournee?.[tournee.id]}
                        activeClient={activeClient}
                        overId={overId}
                        duree={dureeParTournee?.[tournee.id]}
                        distance={distanceParTournee?.[tournee.id]}
                        vehicules={vehicules}
                        onAssignVehicule={onAssignVehicule}
                    />
                ))}
            </div>
            <DragOverlay>
                {activeClient && <ClientOverlay client={activeClient} />}
            </DragOverlay>
        </DndContext>
    );
}