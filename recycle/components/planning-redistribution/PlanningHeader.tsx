'use client';
import { CalendarDaysIcon } from '@heroicons/react/24/outline';

export function PlanningHeader() {
    return (
        <div className="flex items-center gap-3">
            <div className="rounded-xl bg-green-50 p-2">
                <CalendarDaysIcon className="h-6 w-6 text-green-700" />
            </div>

            <div>
                <h1 className="text-xl font-bold text-gray-900">
                    Planning redistribution
                </h1>
                <p className="text-sm text-gray-500">
                    Vue globale — tous les collecteurs
                </p>
            </div>
        </div>
    );
}