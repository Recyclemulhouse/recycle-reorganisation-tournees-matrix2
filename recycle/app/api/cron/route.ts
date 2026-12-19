/**
 * API ROUTE POUR CRON VERCEL - SYNCHRONISATION MENSUELLE
 *
 * Cette route est appelée automatiquement chaque mois par le cron Vercel
 * pour synchroniser les tournées du mois M+6 avec le template du mois M+5.
 *
 * Configuration dans vercel.json
 *
 * Sécurité : Vérifie le token CRON_SECRET pour éviter les appels non autorisés
 */

import { NextRequest, NextResponse } from 'next/server';
import { synchroniserMoisSuivant } from '@/app/lib/actionsTournees';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request: NextRequest) {
    try {
        // Vérification du token de sécurité
        const authHeader = request.headers.get('authorization');

        // En production, vérifier le token
        if (process.env.NODE_ENV === 'production') {
            const expectedToken = process.env.CRON_SECRET;

            if (!expectedToken) {
                console.error('❌ CRON_SECRET non configuré');
                return NextResponse.json(
                    { error: 'Configuration incorrecte' },
                    { status: 500 }
                );
            }

            if (authHeader !== `Bearer ${expectedToken}`) {
                console.error('❌ Token de cron invalide');
                return NextResponse.json(
                    { error: 'Non autorisé' },
                    { status: 401 }
                );
            }
        }

        console.log('🚀 Lancement de la synchronisation mensuelle automatique...');

        // Exécuter la synchronisation
        const result = await synchroniserMoisSuivant();

        if (result.success) {
            console.log('✅ Synchronisation réussie:', result.message);
            return NextResponse.json({
                ...result,
                success: true
            }, { status: 200 });
        } else {
            console.error('❌ Synchronisation échouée:', result.message);
            return NextResponse.json({
                success: false,
                error: result.message
            }, { status: 500 });
        }

    } catch (error) {
        console.error('❌ Erreur fatale dans le cron:', error);
        return NextResponse.json({
            success: false,
            error: 'Erreur serveur: ' + (error instanceof Error ? error.message : 'Erreur inconnue')
        }, { status: 500 });
    }
}
