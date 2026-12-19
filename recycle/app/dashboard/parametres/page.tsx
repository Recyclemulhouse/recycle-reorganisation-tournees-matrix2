export const dynamic = "force-dynamic";
import UsersTable from "@/app/ui/parametres/usersTable";
import { PublicUsersProvider } from "@/app/contexte/publicUserContexte";
import { PublicUser } from "@/app/lib/definition";
import { getUsersFromDatabase } from "@/app/lib/serverUtils";

export default async function Parametres() {
    let users: PublicUser[] = [];
    
    try {
        // Récupération directe depuis la base de données
        users = await getUsersFromDatabase();
    } catch (error) {
        console.error('Erreur lors du chargement des utilisateurs:', error);
        // En cas d'erreur, on continue avec un tableau vide
    }

    return (
        <div className="space-y-6">
            <div className="border-b border-gray-200 pb-4">
                <h1 className="text-2xl font-bold text-gray-900">Paramètres</h1>
                <p className="text-gray-600 mt-2">Gestion des utilisateurs et des paramètres système</p>
            </div>
            <PublicUsersProvider initialUsers={users}>
                <UsersTable />
            </PublicUsersProvider>
        </div>
    );
}