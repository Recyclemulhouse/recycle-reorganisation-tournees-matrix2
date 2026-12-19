'use client'

import { AppToaster } from '../ui/components/reusable/AppToaster'
import toast from 'react-hot-toast'

import { EmptyListState } from '../ui/components/reusable/EmptyListState'
import { EntrepriseStatusBadge } from '../ui/components/reusable/EntrepriseStatusBadge'
import { TourneeStatusBadge } from '../ui/components/reusable/TourneeStatusBadge'
import { VehicleLoadGauge } from '../ui/components/reusable/VehicleLoadGauge'

export default function TestComponentsPage() {
  return (
    <div className="p-10 space-y-10">
      <h1 className="text-2xl font-bold">Test Components</h1>

      {/* TOASTER */}
      <section className="space-y-4">
        <h2 className="text-xl font-semibold">Toaster</h2>

        <div className="flex gap-4">
          <button
            className="px-4 py-2 bg-green-600 text-white rounded"
            onClick={() => toast.success('Success toast')}
          >
            Success
          </button>

          <button
            className="px-4 py-2 bg-red-600 text-white rounded"
            onClick={() => toast.error('Error toast')}
          >
            Error
          </button>

          <button
            className="px-4 py-2 bg-gray-600 text-white rounded"
            onClick={() => toast('Normal toast')}
          >
            Normal
          </button>
        </div>

        {/* si AppToaster no está en layout.tsx, lo puedes poner aquí */}
        <AppToaster />
      </section>

      {/* EMPTY LIST STATE */}
      <section className="space-y-4">
        <h2 className="text-xl font-semibold">EmptyListState</h2>
        <EmptyListState />
      </section>

      {/* ENTREPRISE STATUS BADGE */}
      <section className="space-y-4">
        <h2 className="text-xl font-semibold">EntrepriseStatusBadge</h2>

        <div className="flex gap-4">
          <EntrepriseStatusBadge status="ouverte" />
          <EntrepriseStatusBadge status="fermee" />
          <EntrepriseStatusBadge status="non_collectee" />
        </div>
      </section>

      {/* TOURNEE STATUS BADGE */}
      <section className="space-y-4">
        <h2 className="text-xl font-semibold">TourneeStatusBadge</h2>

        <div className="flex gap-4">
          <TourneeStatusBadge status="en_cours" />
          <TourneeStatusBadge status="non_collecte" />
          <TourneeStatusBadge status="terminee" />
          
        </div>
      </section>

      {/* VEHICLE LOAD GAUGE */}
      <section className="space-y-4">
        <h2 className="text-xl font-semibold">VehicleLoadGauge</h2>

        <div className="space-y-2 max-w-sm">
          <VehicleLoadGauge usedBuckets={20} capacityBuckets={100} className="Jumpy 1" />
          <VehicleLoadGauge usedBuckets={60} capacityBuckets={100} className="Jumpy 2" />
          <VehicleLoadGauge usedBuckets={95} capacityBuckets={100} className="Petit véhicule" />
        </div>
      </section>
    </div>
  )
}