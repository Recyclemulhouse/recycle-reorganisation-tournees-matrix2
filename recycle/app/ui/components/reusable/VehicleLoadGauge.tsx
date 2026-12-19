"use client";

import * as React from "react"
import { cn } from "@/lib/utils"

type VehicleLoadGaugeProps = {
  usedBuckets: number      
  capacityBuckets: number  
  newBuckets?: number      
  className?: string
}

function clampPercentage(value: number): number {
  if (Number.isNaN(value) || !Number.isFinite(value)) return 0
  return Math.max(0, Math.min(100, value))
}

function getGaugeColor(percentage: number, isOverloaded: boolean): string {
  if (isOverloaded || percentage >= 90) return "bg-red-500"
  if (percentage >= 70) return "bg-amber-500"
  return "bg-emerald-500"
}

export function VehicleLoadGauge({
                                   usedBuckets,
                                   capacityBuckets,
                                   newBuckets = 0,
                                   className,
                                 }: VehicleLoadGaugeProps) {
  const safeCapacity   = capacityBuckets > 0 ? capacityBuckets : 1
  const totalUsed      = usedBuckets + newBuckets
  
  // Calculamos el porcentaje real (puede ser > 100)
  const realTotalPct   = (totalUsed / safeCapacity) * 100
  const isOverloaded   = totalUsed > capacityBuckets
  
  // Para la visualización, limitamos al 100%
  const historiquePct  = clampPercentage((usedBuckets / safeCapacity) * 100)
  
  // La capa "new" solo debe ocupar el espacio restante hasta el 100% 
  // o su tamaño real si cabe.
  const newPctVisible  = clampPercentage(realTotalPct - historiquePct)
  
  const gaugeColor     = getGaugeColor(realTotalPct, isOverloaded)
  const restants       = Math.max(0, capacityBuckets - totalUsed)

  const doubleLayer = newBuckets > 0

  return (
      <div className={cn("space-y-1", className)}>
        <div className="flex items-center justify-between text-xs font-medium">
          <span className={cn(isOverloaded ? "text-red-600 font-bold" : "text-muted-foreground")}>
            {totalUsed} / {capacityBuckets} seaux
          </span>
          <span
              className="text-[10px] uppercase tracking-wider"
              style={{ color: isOverloaded ? "#dc2626" : "#9ca3af" }}
          >
            {isOverloaded ? "Surcharge !" : `${restants} restants`}
          </span>
        </div>

        <div
            className={cn(
                "h-2 w-full overflow-hidden rounded-full bg-slate-200 relative",
                isOverloaded && "ring-1 ring-red-200"
            )}
            role="progressbar"
        >
          {doubleLayer ? (
              <>
                {/* Capa 1 — stops históricos (Gris oscuro) */}
                <div
                    className="absolute left-0 top-0 h-full bg-slate-400 transition-all duration-500 ease-out"
                    style={{ width: `${historiquePct}%`, zIndex: 1 }}
                />
                {/* Capa 2 — stops nuevos (Dinámica) */}
                <div
                    className={cn(
                        "absolute top-0 h-full transition-all duration-500 ease-out",
                        gaugeColor
                    )}
                    style={{
                      left: `${historiquePct}%`,
                      width: `${newPctVisible}%`,
                      zIndex: 2
                    }}
                />
              </>
          ) : (
              <div
                  className={cn(
                      "h-full transition-all duration-500 ease-out",
                      gaugeColor
                  )}
                  style={{ width: `${clampPercentage(realTotalPct)}%` }}
              />
          )}
        </div>
      </div>
  )
}