'use client'

import React, { useState } from "react"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs"

import LogsTab from "@/app/ui/logs/LogsTab"
import IncidentsTab from "@/app/ui/logs/IncidentsTab"


export default function PlanningPage() {
  const [activeTab, setActiveTab] = useState<"incidents" | "logs">("incidents")

  return (
    <div className="container mx-auto p-6 space-y-6">
      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as "incidents" | "logs")}
        className="space-y-6"
      >
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="incidents">Incidents</TabsTrigger>
          <TabsTrigger value="logs">Logs</TabsTrigger>
        </TabsList>

        <TabsContent value="incidents" className="space-y-6">
          <IncidentsTab />
        </TabsContent>

        <TabsContent value="logs" className="space-y-6">
          <LogsTab />
        </TabsContent>

      </Tabs>
    </div>
  )
}
