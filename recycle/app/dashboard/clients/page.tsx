import React from "react";
import ClientTable from "@/app/ui/dashboard/clients/clientsTable";
import { fetchAllClientData, fetchAllDisponibilitesEnCours } from "@/app/lib/data";

export default async function Page() {
  // Charger uniquement les données nécessaires pour cette page
  const [clients, disponibilites] = await Promise.all([
    fetchAllClientData(),
    fetchAllDisponibilitesEnCours()
  ]);

  return (
    <div className="w-full">
      <div className="mt-4 flex flex-col items-center gap-2 md:mt-8">
        <ClientTable initialClients={clients} initialDisponibilites={disponibilites} />
      </div>
    </div>
  );
}
