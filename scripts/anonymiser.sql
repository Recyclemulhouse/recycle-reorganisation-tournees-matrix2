-- Anonymise une COPIE de la base réelle avant de s'en servir en développement.
-- Usage : createdb recycle_anon -T recycle_reelle ; psql -d recycle_anon -f scripts/anonymiser.sql
-- puis : pg_dump --data-only --no-owner -n public recycle_anon > database/02_seed_anonymise.sql
-- Le fichier produit reste hors du dépôt (.gitignore).
BEGIN;

-- Clients : plus de nom, de contact, d'adresse ni de texte libre.
-- Les coordonnées sont décalées de façon stable d'environ 150 m au plus.
WITH numerotes AS (
    SELECT entreprise, row_number() OVER (ORDER BY entreprise) AS n FROM entreprise
)
UPDATE entreprise e SET
    raison_sociale        = 'Client ' || lpad(numerotes.n::text, 3, '0'),
    adresse_site          = NULL,
    contact_principal     = NULL,
    role_contact_principal= NULL,
    email_principal       = 'client' || lpad(numerotes.n::text, 3, '0') || '@exemple.invalid',
    tel_principal         = NULL,
    contact_facturation   = NULL,
    tel_facturation       = NULL,
    email_facturation     = NULL,
    adresse_facturation   = NULL,
    info_facturation      = NULL,
    contact_site          = NULL,
    tel_contact_site      = NULL,
    info_generale         = NULL,
    point_gps             = NULL,
    chiffre_affaire_theorique = NULL,
    adresse_lat = e.adresse_lat + ((('x' || substr(md5(e.entreprise::text || 'lat'), 1, 6))::bit(24)::int / 16777215.0) - 0.5) * 0.0026,
    adresse_lng = e.adresse_lng + ((('x' || substr(md5(e.entreprise::text || 'lng'), 1, 6))::bit(24)::int / 16777215.0) - 0.5) * 0.0040
FROM numerotes
WHERE numerotes.entreprise = e.entreprise
  AND e.adresse_lat IS NOT NULL AND e.adresse_lat <> 0;

WITH numerotes AS (
    SELECT entreprise, row_number() OVER (ORDER BY entreprise) AS n FROM entreprise
)
UPDATE entreprise e SET
    raison_sociale = 'Client ' || lpad(numerotes.n::text, 3, '0'),
    adresse_site = NULL, contact_principal = NULL, role_contact_principal = NULL,
    email_principal = 'client' || lpad(numerotes.n::text, 3, '0') || '@exemple.invalid',
    tel_principal = NULL, contact_facturation = NULL, tel_facturation = NULL,
    email_facturation = NULL, adresse_facturation = NULL, info_facturation = NULL,
    contact_site = NULL, tel_contact_site = NULL, info_generale = NULL,
    point_gps = NULL, chiffre_affaire_theorique = NULL
FROM numerotes
WHERE numerotes.entreprise = e.entreprise
  AND (e.adresse_lat IS NULL OR e.adresse_lat = 0);

-- Textes libres saisis par les équipes
UPDATE tourneeentreprise SET commentaire_gestionnaire = NULL, commentaire_collecteur = NULL, motif_attente = NULL;
UPDATE tournee SET commentaire = NULL, tournee_exceptionnelle_raison = NULL;
UPDATE incident_entreprise SET commentaire = NULL, notify_log_message = NULL, notify_error = NULL;

-- Comptes : noms et emails génériques, mot de passe de dev « password123 »
WITH numerotes AS (SELECT id, role, row_number() OVER (PARTITION BY role ORDER BY id) AS n FROM users)
UPDATE users u SET
    name  = initcap(numerotes.role) || ' ' || numerotes.n,
    email = numerotes.role || numerotes.n || '@recycle.local',
    password_hash = crypt('password123', gen_salt('bf', 10))
FROM numerotes WHERE numerotes.id = u.id;

COMMIT;
