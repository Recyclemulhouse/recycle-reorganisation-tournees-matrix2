import { auth } from '@/auth';
import { redirect } from 'next/navigation';
import { fetchAllCollecteurs } from '@/app/lib/data';

export default async function CollecteurPage() {
  // Vérification de l'authentification et récupération de la session
  const session = await auth();

  if (!session?.user) {
    redirect('/login');
  }

  // Si c'est un collecteur, rediriger vers sa propre page
  if (session.user.role === 'collecteur' && session.user.collecteur_id) {
    redirect(`/collecteur/${session.user.collecteur_id}`);
  }

  // Si c'est un gestionnaire, rediriger vers le premier collecteur disponible
  if (session.user.role === 'gestionnaire') {
    const collecteurs = await fetchAllCollecteurs();
    if (collecteurs.length > 0) {
      redirect(`/collecteur/${collecteurs[0].collecteur_id}`);
    }
    // Si aucun collecteur n'existe, rediriger vers le dashboard
    redirect('/dashboard');
  }

  // Sinon, rediriger vers la page non autorisée
  redirect('/not-allowed');
}