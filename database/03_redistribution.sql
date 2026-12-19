-- Migration : traçabilité des redistributions et statut d'annulation unique.
-- À jouer une fois sur une base existante (idempotent).

-- 1. Un seul statut d'annulation : 'annulée' (la validation des étudiants écrivait 'annulee')
UPDATE tournee SET statut_tournee = 'annulée' WHERE statut_tournee = 'annulee';

-- 2. Une ligne par redistribution validée
CREATE TABLE IF NOT EXISTS redistribution (
    id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tournees_annulees  uuid[] NOT NULL,
    date_annulee       date NOT NULL,
    mode               varchar(20) NOT NULL DEFAULT 'insertion',
    cree_le            timestamptz NOT NULL DEFAULT now(),
    cree_par           integer REFERENCES users(id) ON DELETE SET NULL,
    annulee_le         timestamptz,
    annulee_par        integer REFERENCES users(id) ON DELETE SET NULL
);

-- 3. Chaque changement apporté par une redistribution, pour pouvoir revenir en arrière
--    type 'ajout'       : client replacé (ligne créée dans la tournée d'accueil)
--    type 'deplacement' : client déjà prévu changé de tournée ou d'ordre de passage
CREATE TABLE IF NOT EXISTS redistribution_mouvement (
    id                 bigserial PRIMARY KEY,
    redistribution_id  uuid NOT NULL REFERENCES redistribution(id) ON DELETE CASCADE,
    type               varchar(20) NOT NULL CHECK (type IN ('ajout', 'deplacement')),
    entreprise         uuid NOT NULL REFERENCES entreprise(entreprise) ON DELETE CASCADE,
    tournee_avant      uuid REFERENCES tournee(tournee_id) ON DELETE CASCADE,
    index_avant        smallint,
    collecteur_avant   uuid,
    tournee_apres      uuid NOT NULL REFERENCES tournee(tournee_id) ON DELETE CASCADE,
    index_apres        smallint
);
CREATE INDEX IF NOT EXISTS idx_redistribution_mouvement_redistribution ON redistribution_mouvement(redistribution_id);

ALTER TABLE tourneeentreprise ADD COLUMN IF NOT EXISTS redistribution_id uuid REFERENCES redistribution(id) ON DELETE SET NULL;

-- Tournées exceptionnelles créées par une redistribution (supprimées si on l'annule)
ALTER TABLE redistribution ADD COLUMN IF NOT EXISTS tournees_creees uuid[] NOT NULL DEFAULT '{}';
