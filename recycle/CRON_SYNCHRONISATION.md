# Synchronisation Automatique Mensuelle des Tournées

## Vue d'ensemble

Ce système gère automatiquement la synchronisation des tournées futures au-delà de la fenêtre temporelle de +6 mois, en utilisant un cron job Vercel qui s'exécute chaque mois.

## Architecture

### 1. Cron Job Vercel

**Fichier:** `vercel.json`
```json
{
  "crons": [
    {
      "path": "/api/cron",
      "schedule": "0 2 1 * *"
    }
  ]
}
```

- **Fréquence:** Le 1er de chaque mois à 2h du matin
- **Format cron:** `minute heure jour_du_mois mois jour_de_la_semaine`
- **Limite:** 2 crons maximum sur le plan Hobby de Vercel

### 2. API Route

**Fichier:** `app/api/cron/route.ts`

- Vérifie le token de sécurité (`CRON_SECRET`)
- Appelle la fonction `synchroniserMoisSuivant()`
- Retourne le résultat avec logs détaillés

### 3. Fonction de Synchronisation

**Fichier:** `app/lib/actionsTournees.ts` - fonction `synchroniserMoisSuivant()`

#### Logique de synchronisation

La fonction synchronise le **mois M+6** en utilisant comme template **la dernière semaine du mois M+5**.

**Exemple concret:**
- **Aujourd'hui:** 12 octobre 2025 (mois M)
- **Mois de référence (M+5):** Mars 2026
- **Mois à synchroniser (M+6):** Avril 2026

Pour chaque tournée d'Avril 2026, le système va :
1. Prendre la **dernière tournée non exceptionnelle** de Mars 2026 comme template
2. **Supprimer** les entreprises qui ne sont plus dans le template
3. **Ajouter** les entreprises manquantes
4. **Réorganiser tous les index** pour correspondre exactement au template
5. **Préserver** les données métier : `is_entreprise_ouverte`, commentaires, seaux, etc.

#### Algorithme détaillé

Pour chaque **collecteur**, pour chaque **jour ouvré** (lundi-vendredi), pour chaque **tournée index** (1-5) :

```
1. RÉCUPÉRATION DU TEMPLATE
   └─ Trouver la dernière tournée NON EXCEPTIONNELLE du mois M+5
   └─ Exclure les semaines marquées comme exceptionnelles
   └─ Récupérer toutes les entreprises avec leur ordre

2. POUR CHAQUE TOURNÉE DU MOIS M+6
   ├─ Récupérer les entreprises existantes avec leurs données
   │
   ├─ SUPPRESSION
   │  └─ Supprimer les entreprises qui ne sont plus dans le template
   │
   ├─ RÉORGANISATION
   │  ├─ Pour chaque entreprise du template (dans l'ordre)
   │  │  ├─ Si entreprise existe → Mettre à jour son index
   │  │  │                        → Préserver toutes ses données
   │  │  └─ Si entreprise manque → L'ajouter avec index correct
   │  │                          → Données par défaut (ouverte = true)
   │
   └─ BATCH SQL
      ├─ UPDATE en masse des index
      └─ INSERT en masse des nouvelles entreprises
```

#### Données préservées lors de la synchronisation

✅ **Préservé :**
- `is_entreprise_ouverte` (CRITIQUE - gestion des fermetures)
- `commentaire_collecteur`
- `nb_seaux_effectif_5l`, `nb_seaux_effectif_22l`, `nb_seaux_effectif_120l`
- `statut_tournee_entreprise`
- `heure_debut_tournee_entreprise`, `heure_fin_tournee_entreprise`
- `incident_archived`, `incident_archived_at`

❌ **Non préservé :**
- `tournee_entreprise_index` → RÉORGANISÉ selon le template
- `commentaire_gestionnaire` → Pris du template

## Configuration Vercel

### Variables d'environnement

Ajouter dans les settings Vercel :

```bash
CRON_SECRET=votre_token_secret_ici
```

**Génération d'un token sécurisé:**
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### Déploiement

1. Commiter les fichiers :
   - `vercel.json`
   - `app/api/cron/route.ts`
   - Modifications dans `app/lib/actionsTournees.ts`

2. Déployer sur Vercel :
   ```bash
   vercel --prod
   ```

3. Vérifier dans le dashboard Vercel :
   - Onglet "Cron Jobs" → Le cron doit apparaître
   - Onglet "Settings" → "Environment Variables" → CRON_SECRET configuré

### Test manuel

Vous pouvez tester le cron sans attendre le 1er du mois :

```bash
curl -X GET https://votre-domaine.vercel.app/api/cron \
  -H "Authorization: Bearer VOTRE_CRON_SECRET"
```

## Interface UI - Gestion des Fermetures Futures

**Fichier:** `app/ui/dashboard/tournee/GestionFermetureFutureModal.tsx`

### Fonctionnalité

Modal permettant de gérer les fermetures d'entreprises au-delà de +6 mois :
- Chargement à la demande (pas d'impact sur les performances)
- Sélection par mois (M+6 à M+12)
- Toggle ouvert/fermé pour chaque entreprise
- Toasts de confirmation

### Intégration (TODO)

Ajouter un bouton dans le planning pour ouvrir ce modal :

```tsx
import GestionFermetureFutureModal from '@/app/ui/dashboard/tournee/GestionFermetureFutureModal';

// Dans votre composant planning
const [showFutureModal, setShowFutureModal] = useState(false);

<button onClick={() => setShowFutureModal(true)}>
  Gérer fermetures futures (>6 mois)
</button>

<GestionFermetureFutureModal
  isOpen={showFutureModal}
  onClose={() => setShowFutureModal(false)}
  collecteurId={collecteurId}
  collecteurNom={collecteurNom}
/>
```

## Monitoring et Logs

### Logs Vercel

Chaque exécution du cron génère des logs :
- ✅ Nombre d'entreprises ajoutées
- ✅ Nombre d'entreprises préservées
- ✅ Détails par collecteur
- ❌ Erreurs avec stack traces

**Accès aux logs:**
- Dashboard Vercel → Votre projet → Functions → Chercher `/api/cron`

### Logs applicatifs

Dans `actionsTournees.ts`, les logs console incluent :
```
🔄 Synchronisation du mois [date] depuis le template de [date]
✅ Synchronisation terminée : X entreprises ajoutées, Y préservées
❌ Erreur lors de la synchronisation: [détails]
```

## Sécurité

### Protection de l'endpoint

L'API `/api/cron` est protégée par :
1. **Token Bearer:** Vérifie `Authorization: Bearer ${CRON_SECRET}`
2. **Environnement:** En production uniquement (pas de vérification en dev)
3. **Vercel Cron:** Seul Vercel peut appeler l'endpoint avec le bon token

### Limites

- **Timeout:** 10 minutes max (limite Vercel Serverless)
- **Transactions SQL:** Utilise BEGIN/COMMIT/ROLLBACK pour garantir la cohérence
- **Idempotence:** Peut être relancé plusieurs fois sans duplication

## Dépannage

### Le cron ne s'exécute pas

1. Vérifier que `vercel.json` est à la racine du projet
2. Vérifier dans le dashboard Vercel → Cron Jobs
3. Vérifier que vous n'avez pas dépassé la limite de 2 crons (plan Hobby)

### Erreur "Non autorisé"

1. Vérifier que `CRON_SECRET` est bien défini dans les env variables Vercel
2. Vérifier que le token est identique dans le header et dans Vercel

### Timeout

Si le cron timeout, c'est qu'il y a trop de données à synchroniser. Solutions :
1. Optimiser les requêtes SQL (déjà fait avec batch operations)
2. Augmenter le plan Vercel (Pro = 60 secondes, Enterprise = configurable)
3. Réduire le nombre de collecteurs/tournées

### Données incohérentes

Si les données sont incohérentes après synchronisation :
1. Vérifier les logs Vercel pour identifier l'erreur
2. La transaction SQL garantit que tout est committé ou rien (rollback automatique)
3. Relancer le cron manuellement pour réessayer

## Évolution Future

### Améliorations possibles

1. **Interface de monitoring**
   - Dashboard affichant l'historique des synchronisations
   - Statistiques par collecteur
   - Bouton "Synchroniser maintenant"

2. **Notifications**
   - Email/Slack en cas d'échec du cron
   - Rapport mensuel après synchronisation

3. **Synchronisation partielle**
   - Bouton "Synchroniser ce collecteur uniquement"
   - Synchronisation manuelle d'une semaine spécifique

4. **Logs enrichis**
   - Historique des modifications dans la DB
   - Audit trail complet

## Résumé des Fichiers Modifiés/Créés

```
✨ Nouveaux fichiers:
├── vercel.json                                    (config cron)
├── app/api/cron/route.ts                          (endpoint API)
├── app/ui/dashboard/tournee/GestionFermetureFutureModal.tsx  (UI)
└── CRON_SYNCHRONISATION.md                        (cette doc)

📝 Fichiers modifiés:
├── app/lib/actionsTournees.ts                     (fonction synchroniserMoisSuivant)
└── app/layout.tsx                                 (Toaster déjà ajouté précédemment)
```

## Contact & Support

En cas de problème, vérifier dans l'ordre :
1. Logs Vercel
2. Cette documentation
3. Code source de `synchroniserMoisSuivant()` avec commentaires détaillés
