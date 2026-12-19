import React, { useState } from 'react';
import {
  ChatBubbleBottomCenterIcon,
  KeyIcon,
  XMarkIcon,
  UserCircleIcon,
  PhoneIcon,
  InformationCircleIcon,
  BuildingStorefrontIcon,
} from '@heroicons/react/24/outline';

import { TourneeEntreprise } from '@/app/lib/definition';
import { useClientData } from '@/app/contexte/clientDataContexte';
import Tooltip from '../dashboard/tooltip';
import {
  collecteurModifInitNextTourneeEntreprise,
  collecteurModifTourneeEntreprise,
  updateEntrepriseIsOpen,
} from '@/app/lib/actionsTournees';
import { useTourneesEntreprise } from '@/app/contexte/tourneesEntrepriseContexte';
import { useRefreshData } from '../dashboard/tournee/gestionnaire';

interface CommentaireCollecteurProps {
  isOpen: boolean;
  onClose: () => void;
  tourneeEntreprise: TourneeEntreprise;
}

const CommentaireCollecteur = ({
  tourneeEntreprise,
  isOpen,
  onClose,
}: CommentaireCollecteurProps) => {
  // Tous les hooks doivent être appelés en premier, avant toute logique conditionnelle
  const { getClientById } = useClientData();
  const { getTourneesEntrepriseByTourneeId } = useTourneesEntreprise();
  const refreshData = useRefreshData();
  const client = getClientById(tourneeEntreprise.entreprise);
  
  const [showConfirmFerme, setShowConfirmFerme] = useState(false);
  const [isSignaling, setIsSignaling] = useState(false);

  const [collecteurModif, setCollecteurModif] = useState({
    entreprise: tourneeEntreprise.entreprise,
    tournee_id: tourneeEntreprise.tournee_id,
    collecteur_id: tourneeEntreprise.collecteur_id,
    commentaire_collecteur: tourneeEntreprise.commentaire_collecteur,
    nb_seaux_effectif_5l:
      tourneeEntreprise.nb_seaux_effectif_5l > 0
        ? tourneeEntreprise.nb_seaux_effectif_5l
        : client?.nb_seaux_theorique_5l || 0,
    nb_seaux_effectif_22l:
      tourneeEntreprise.nb_seaux_effectif_22l > 0
        ? tourneeEntreprise.nb_seaux_effectif_22l
        : client?.nb_seaux_theorique_22l || 0,
    nb_seaux_effectif_120l:
      tourneeEntreprise.nb_seaux_effectif_120l > 0
        ? tourneeEntreprise.nb_seaux_effectif_120l
        : client?.nb_seaux_theorique_120l || 0,
    // --- Cas récurrent signalé par le collecteur ---
    cas_recurrent: (tourneeEntreprise.cas_recurrent as 'rien' | 'trop_lourd' | 'hyper_lourd' | 'vide' | 'deborde' | null) || null,
    statut_tournee_entreprise: tourneeEntreprise.statut_tournee_entreprise,
    heure_debut_tournee_entreprise: tourneeEntreprise.heure_debut_tournee_entreprise,
    heure_fin_tournee_entreprise: tourneeEntreprise.heure_fin_tournee_entreprise,
  });

  const entreprises = getTourneesEntrepriseByTourneeId(tourneeEntreprise.tournee_id);

  // Vérifications conditionnelles après tous les hooks
  if (!client) {
    return null;
  }

  if (!isOpen) {
    return null;
  }

  /* ------------------------------------------------------------------
     Adresse complète = adresse_site + code_postal + ville
  ------------------------------------------------------------------ */
  const fullAddress = [
    client.adresse_site?.trim(),
    client.code_postal?.toString().trim(),
    client.ville?.trim(),
  ]
    .filter(Boolean)
    .join(' ');

  // Utiliser le point GPS en priorité s'il est renseigné, sinon l'adresse textuelle
  const googleMapsUrl = client.point_gps
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(client.point_gps)}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fullAddress)}`;

  /* ---------------------------- handlers ---------------------------- */
  const handleSeauxChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setCollecteurModif({
      ...collecteurModif,
      [name]: value,
    });
  };

  const handleSubmit = () => {
    const now = new Date();
    const heure_debut_premiere_validation = tourneeEntreprise.heure_fin_tournee_entreprise || now;
    const heure_fin_premiere_validation = tourneeEntreprise.heure_fin_tournee_entreprise || now;

    const modifWithNumbers: Partial<TourneeEntreprise> = {
      ...collecteurModif,
      nb_seaux_effectif_5l: collecteurModif.nb_seaux_effectif_5l || 0,
      nb_seaux_effectif_22l: collecteurModif.nb_seaux_effectif_22l || 0,
      nb_seaux_effectif_120l: collecteurModif.nb_seaux_effectif_120l || 0,
      // --- Cas récurrent ---
      cas_recurrent: collecteurModif.cas_recurrent ?? null,
      statut_tournee_entreprise: 'terminee',
      heure_fin_tournee_entreprise: heure_fin_premiere_validation,
    };
    collecteurModifTourneeEntreprise(modifWithNumbers);

    /* -------- passer l'entreprise suivante en cours -------- */
    const toutesEntreprises = getTourneesEntrepriseByTourneeId(tourneeEntreprise.tournee_id);
    
    // Trouver la prochaine entreprise ouverte après l'entreprise actuelle
    const entrepriseSuivante = toutesEntreprises
      .sort((a, b) => a.tournee_entreprise_index - b.tournee_entreprise_index)
      .find(e => 
        e.tournee_entreprise_index > tourneeEntreprise.tournee_entreprise_index && 
        e.is_entreprise_ouverte
      );

    if (entrepriseSuivante) {
      const nextEntreprise: Partial<TourneeEntreprise> = {
        entreprise: entrepriseSuivante.entreprise,
        tournee_id: entrepriseSuivante.tournee_id,
        collecteur_id: tourneeEntreprise.collecteur_id,
        statut_tournee_entreprise:
          entrepriseSuivante.statut_tournee_entreprise === 'terminee'
            ? 'terminee'
            : 'en_cours',
        heure_debut_tournee_entreprise: heure_debut_premiere_validation,
      };
      collecteurModifInitNextTourneeEntreprise(nextEntreprise);
    }
    refreshData();
    onClose();
  };

  /* ----------------------------- render ----------------------------- */
  return (
    <div className='fixed top-0 inset-0 bg-black text-black bg-opacity-50 z-20 overflow-auto'>
      <div className='relative bg-white overflow-auto p-6 rounded-lg max-w-lg w-full'>
        <XMarkIcon
          className='w-6 h-6 text-black absolute top-2 right-2 cursor-pointer'
          onClick={onClose}
        />

        {/* ---------- En-tête client ---------- */}
        <h1 className='text-center tracking-wider font-bold p-2 bg-green-800 rounded-md text-white'>
          {client.raison_sociale}
        </h1>

        <h2 className='text-center font-bold text-black'>Informations</h2>
        <div className='p-2'>
          <Tooltip text='Contact site'>
            <p className='flex text-black'>
              <UserCircleIcon className='w-5 flex-shrink-0 text-green-800 mr-3' />
              {client.contact_site || 'Non renseigné'}
            </p>
          </Tooltip>

          {/* -------- Adresse (mise à jour) -------- */}
          <Tooltip text='Adresse'>
            <a
              href={googleMapsUrl}
              target='_blank'
              rel='noopener noreferrer'
              className='flex text-blue-500 hover:underline'
            >
              <BuildingStorefrontIcon className='w-5 flex-shrink-0 text-green-800 mr-3' />
              {fullAddress || 'Non renseigné'}
            </a>
          </Tooltip>

          <Tooltip text='Tel contact site'>
            <p className='flex text-black'>
              <PhoneIcon className='w-5 flex-shrink-0 text-green-800 mr-3' />
              {client.tel_contact_site ? (
                <a 
                  href={`tel:${client.tel_contact_site}`}
                  className="text-blue-600 hover:text-blue-800 underline"
                >
                  {client.tel_contact_site}
                </a>
              ) : (
                'Non renseigné'
              )}
            </p>
          </Tooltip>

          <Tooltip text='Accès site'>
            <p className='flex text-black'>
              <KeyIcon className='w-5 flex-shrink-0 text-green-800 mr-3' />
              {client.acces || 'Non renseigné'}
            </p>
          </Tooltip>

          <Tooltip text='Infos générales de collecte'>
            <p
              className='flex text-black'
              style={{ whiteSpace: 'pre-line' }}
            >
              <InformationCircleIcon className='w-5 flex-shrink-0 text-green-800 mr-3' />
              {client.info_generale || 'Non renseigné'}
            </p>
          </Tooltip>

          {tourneeEntreprise.commentaire_gestionnaire && (
            <Tooltip text='Commentaire Téo'>
              <p
                className='flex p-5 border-l border-orange-800 w-full m-2 font-medium'
                style={{ whiteSpace: 'pre-line' }}
              >
                <ChatBubbleBottomCenterIcon className='w-8 text-orange-800 mr-3 pb-2' />
                {tourneeEntreprise.commentaire_gestionnaire}
              </p>
            </Tooltip>
          )}
        </div>



        {/* ------------------- Champs seaux ------------------- */}
        <div className='mb-4'>
          <label
            className='block text-gray-700 text-sm font-bold mb-2'
            htmlFor='nb_seaux_effectif_22l'
          >
            Nombre de 22 L
          </label>
          <input
            type='number'
            min='0'
            name='nb_seaux_effectif_22l'
            value={collecteurModif.nb_seaux_effectif_22l}
            onChange={handleSeauxChange}
            className='w-full p-2 border rounded text-black'
          />
        </div>

        {/* ------------------- Section Cas Récurrent ------------------- */}
        <div className='mb-4 flex items-center'>
          <input
            type='checkbox'
            id='cas_recurrent_check'
            name='cas_recurrent_check'
            checked={collecteurModif.cas_recurrent !== null}
            onChange={(e) =>
              setCollecteurModif({
                ...collecteurModif,
                cas_recurrent: e.target.checked ? 'trop_lourd' : null,
              })
            }
            className='w-5 h-5 text-green-800 bg-gray-100 border-gray-300 rounded focus:ring-green-800 focus:ring-2'
          />
          <label
            htmlFor='cas_recurrent_check'
            className='ml-2 text-sm font-medium text-gray-900'
          >
            Signaler un cas récurrent
          </label>
        </div>

        {collecteurModif.cas_recurrent !== null && (
          <div className='mb-4 bg-gray-50 p-4 rounded-lg border border-gray-200'>
            <h3 className='font-bold text-gray-800 mb-3'>Sélectionnez le cas :</h3>
            
            <div className='space-y-2'>
              {([
                { value: 'trop_lourd', label: 'Trop lourd',         color: 'text-orange-700', bg: 'bg-orange-50', border: 'border-orange-200' },
                { value: 'hyper_lourd',label: 'Hyper lourd',        color: 'text-red-600',   bg: 'bg-red-50',    border: 'border-red-200' },
                { value: 'vide',       label: 'Vide',               color: 'text-blue-700',  bg: 'bg-blue-50',   border: 'border-blue-200' },
                { value: 'deborde',    label: 'Débordé — URGENT', color: 'text-red-800 font-bold', bg: 'bg-red-100', border: 'border-red-400' },
              ] as const).map(({ value, label, color, bg, border }) => (
                <label
                  key={value}
                  className={`flex items-center gap-3 px-3 py-2 rounded-lg border cursor-pointer transition-colors ${
                    collecteurModif.cas_recurrent === value
                      ? `${bg} ${border} ring-2 ring-offset-1 ring-current`
                      : 'bg-white border-gray-200 hover:bg-gray-50'
                  }`}
                >
                  <input
                    type='checkbox'
                    checked={collecteurModif.cas_recurrent === value}
                    onChange={() =>
                      setCollecteurModif({
                        ...collecteurModif,
                        cas_recurrent: collecteurModif.cas_recurrent === value ? null : value,
                      })
                    }
                    className='w-4 h-4 accent-green-800'
                  />
                  <span className={`text-sm ${color}`}>{label}</span>
                </label>
              ))}
            </div>
          </div>
        )}

        {/* -------- Commentaire collecte -------- */}
        <h2 className='text-center font-bold pb-2 text-black mt-4'>
          Commentaire sur la collecte
        </h2>

        <textarea
          className='w-full h-24 p-2 mb-4 border rounded-lg text-black'
          value={collecteurModif.commentaire_collecteur}
          onChange={(e) =>
            setCollecteurModif({ ...collecteurModif, commentaire_collecteur: e.target.value })
          }
          placeholder='Écrire un commentaire...'
        />

        {/* -------- Bouton Signaler fermé  -------- */}
        {tourneeEntreprise.is_entreprise_ouverte && (
          <div className='mb-4'>
            <button
              className='w-full py-2 px-4 rounded-lg border-2 border-red-300 text-red-700 font-semibold text-sm hover:bg-red-50 transition'
              onClick={() => setShowConfirmFerme(true)}
            >
              🔒 Signaler l'établissement fermé
            </button>
          </div>
        )}

        {/* ------------------- Actions ------------------- */}
        <div className='flex justify-end'>
          <button
            className='mr-2 bg-green-800 px-4 py-2 rounded-lg text-white'
            onClick={handleSubmit}
          >
            Envoyer
          </button>
          <button
            className='bg-gray-300 text-black px-4 py-2 rounded-lg'
            onClick={onClose}
          >
            Fermer
          </button>
        </div>
      </div>

      {/* ── Modale confirmation « Fermé »  ──────────── */}
      {showConfirmFerme && (
        <div
          className='fixed inset-0 z-30 flex items-center justify-center bg-black/60'
          onClick={() => !isSignaling && setShowConfirmFerme(false)}
        >
          <div
            className='bg-white rounded-2xl shadow-2xl p-6 w-full max-w-sm mx-4 border-t-4 border-orange-400'
            onClick={e => e.stopPropagation()}
          >
            <h2 className='text-base font-bold text-gray-800 mb-1'>
              Signaler fermé
            </h2>
            <p className='text-sm text-gray-600 mb-4'>
              Confirmez-vous que <strong>{client.raison_sociale}</strong> est fermé aujourd'hui ?
              Le gestionnaire sera informé.
            </p>
            <div className='flex gap-3'>
              <button
                onClick={() => setShowConfirmFerme(false)}
                disabled={isSignaling}
                className='flex-1 px-4 py-2 text-sm rounded-lg border border-gray-200 font-semibold text-gray-700 hover:bg-gray-50 transition disabled:opacity-50'
              >
                Annuler
              </button>
              <button
                onClick={async () => {
                  setIsSignaling(true);
                  try {
                    await updateEntrepriseIsOpen(
                      tourneeEntreprise.tournee_id,
                      tourneeEntreprise.entreprise,
                      tourneeEntreprise.collecteur_id,
                      false
                    );
                    refreshData();
                    setShowConfirmFerme(false);
                    onClose();
                  } catch {
                    alert('Erreur lors du signalement');
                  } finally {
                    setIsSignaling(false);
                  }
                }}
                disabled={isSignaling}
                className='flex-1 px-4 py-2 text-sm rounded-lg bg-orange-500 font-bold text-white hover:bg-orange-600 transition disabled:opacity-50'
              >
                {isSignaling ? 'Envoi...' : 'Confirmer fermé'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CommentaireCollecteur;
