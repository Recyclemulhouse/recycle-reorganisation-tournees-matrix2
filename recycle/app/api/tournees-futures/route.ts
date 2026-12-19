/**
 * API ROUTE POUR CHARGER LES TOURNÉES FUTURES (AU-DELÀ DE +6 MOIS)
 *
 * Utilisée par GestionFermetureFutureModal pour charger les tournées
 * d'un mois spécifique au-delà de la fenêtre temporelle principale.
 */

import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/app/lib/db';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { collecteurId, dateDebut, dateFin } = body;

        if (!collecteurId || !dateDebut || !dateFin) {
            return NextResponse.json(
                { error: 'Paramètres manquants : collecteurId, dateDebut, dateFin requis' },
                { status: 400 }
            );
        }

        // Récupérer toutes les tournées entreprises pour ce collecteur dans la plage de dates
        const result = await sql.query(`
            SELECT
                te.entreprise,
                e.raison_sociale,
                te.tournee_id,
                te.date,
                te.is_entreprise_ouverte,
                t.tournee_index,
                te.collecteur_id
            FROM TourneeEntreprise te
            JOIN Entreprise e ON te.entreprise = e.entreprise
            JOIN Tournee t ON te.tournee_id = t.tournee_id
            WHERE te.collecteur_id = $1
            AND te.date >= $2
            AND te.date <= $3
            ORDER BY te.date, t.tournee_index, te.tournee_entreprise_index
        `, [collecteurId, dateDebut, dateFin]);

        return NextResponse.json({
            success: true,
            tournees: result.rows
        }, { status: 200 });

    } catch (error) {
        console.error('Erreur lors du chargement des tournées futures:', error);
        return NextResponse.json({
            success: false,
            error: 'Erreur serveur: ' + (error instanceof Error ? error.message : 'Erreur inconnue')
        }, { status: 500 });
    }
}
