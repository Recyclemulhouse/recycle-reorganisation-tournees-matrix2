import Link from 'next/link';
import { ArrowLeftIcon } from '@heroicons/react/24/outline';
import { GestionnaireRedistribution } from '@/components/planning-redistribution/GestionnaireRedistribution';
import { fetchAllCollecteurs } from '@/app/lib/data';
import { Collecteur } from '@/app/lib/definition';
import { DateProvider } from '@/app/contexte/dateContexte';

export default async function Page() {
    const collecteurs: Collecteur[] = await fetchAllCollecteurs();

    return (
        <DateProvider>
            <div className="p-6 space-y-6">
                <div className="flex items-center justify-between">
                    <Link
                        href="/dashboard"
                        className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 shadow-sm transition-all hover:bg-gray-50 hover:shadow"
                    >
                        <ArrowLeftIcon className="h-4 w-4" />
                        Retour au dashboard
                    </Link>
                </div>

                <GestionnaireRedistribution collecteurs={collecteurs} />
            </div>
        </DateProvider>
    );
}