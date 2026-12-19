'use client'
import { useClientData } from "@/app/contexte/clientDataContexte";
import { ajoutCommentaireGestionnaireTourneeEntreprise,deleteTourneeEntreprise, deleteCurrentAndFutureTourneesEntreprise, updateEntrepriseIsOpen, transfererTourneeEntreprise, transfererTourneeEntrepriseBatch } from "@/app/lib/actionsTournees";
import { useRefreshData } from './gestionnaire';
import { TourneeEntreprise, Collecteur } from "@/app/lib/definition";
import { ArchiveBoxIcon, AtSymbolIcon, BuildingStorefrontIcon, ClockIcon, InformationCircleIcon, PhoneIcon, UserCircleIcon, XMarkIcon, TrashIcon, CheckIcon, ArrowsRightLeftIcon } from "@heroicons/react/24/outline";
import { useState } from "react";
import Tooltip from "../tooltip";
import { format, isBefore } from "date-fns";
import { fr } from "date-fns/locale";
import { useTournee } from "@/app/contexte/tourneeContexte";
import { useDate } from "@/app/contexte/dateContexte";


interface InformationsTourneesEntrepriseProps {
    isOpen: boolean;
    onClose: () => void;
    tourneeEntreprise : TourneeEntreprise;
    collecteurs?: Collecteur[];
}
const InformationsTourneesEntreprise = ({tourneeEntreprise, isOpen, onClose, collecteurs = [] }: InformationsTourneesEntrepriseProps) => {
    const [commentaire, setCommentaire] = useState(tourneeEntreprise.commentaire_gestionnaire);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
    const { getClientById, getDisponibilitesByEntreprise } = useClientData();
    const refreshData = useRefreshData();
    const [isEntrepriseOuverte, setIsEntrepriseOuverte] = useState<boolean>(
      tourneeEntreprise.is_entreprise_ouverte ?? true // Utiliser true comme valeur par défaut si undefined
    ); 

    const currentDate = new Date()

    const handleShowModal = () => {
        setIsModalOpen(true);
      };
    
    const handleShowTransferModal = () => {
        setIsTransferModalOpen(true);
    };

    const handleCloseModal = () => {
        setIsModalOpen(false);
    };

    const handleCloseTransferModal = () => {
        setIsTransferModalOpen(false);
    };


    const client = getClientById(tourneeEntreprise.entreprise)

    // Horaires du jour de la tournée
    const jourSemaine = format(new Date(tourneeEntreprise.date), 'EEEE', { locale: fr }).toLowerCase();
    const dispos = getDisponibilitesByEntreprise(tourneeEntreprise.entreprise);
    const dispoJour = dispos?.find(d => d.jour === jourSemaine);
    const horairesJour = dispoJour
      ? [dispoJour.matin_debut && dispoJour.matin_fin ? `${dispoJour.matin_debut}-${dispoJour.matin_fin}` : null,
         dispoJour.apresmidi_debut && dispoJour.apresmidi_fin ? `${dispoJour.apresmidi_debut}-${dispoJour.apresmidi_fin}` : null]
          .filter(Boolean).join(' / ') || 'Fermé'
      : 'Non renseigné';

    if (!isOpen) {
      return null;
    }

    if (!client) {
      return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6">
            <p>Chargement des données client...</p>
            <button onClick={onClose} className="mt-4 px-4 py-2 bg-gray-300 rounded">
              Fermer
            </button>
          </div>
        </div>
      );
    }
  
    const saveCommentaire = async () => {
        await ajoutCommentaireGestionnaireTourneeEntreprise(tourneeEntreprise, commentaire);
        refreshData();
        onClose();
    };

    const handleCheckboxChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const newValue = e.target.checked;
      setIsEntrepriseOuverte(newValue); // Met à jour localement l'état
  
      try {
        await updateEntrepriseIsOpen(tourneeEntreprise.tournee_id, client.entreprise, tourneeEntreprise.collecteur_id, newValue); // Met à jour dans la base de données
        refreshData(); // Recharger les données
      } catch (error) {
        console.error("Erreur lors de la mise à jour de l'état de l'entreprise", error);
      }
    };

    return (
      <div className="fixed z-10 inset-0 bg-black bg-opacity-50 flex justify-center overflow-auto text-black">
        <div className="relative bg-white overflow-auto p-6 rounded-lg max-w-lg w-full">
          <XMarkIcon className="w-6 h-6 text-black absolute top-2 right-2 cursor-pointer" onClick={onClose} />
          <div>
            
              <h1 className = "text-center tracking-wider font-bold p-2 bg-green-800 text-white rounded-md">{client.raison_sociale}</h1>
              
              <h2 className='text-center font-bold p-2'>Informations</h2>
              <div className=' p-2'>
                <Tooltip text='Contact principal'>
                  <p className='flex p-2'><UserCircleIcon className='w-5 flex-shrink-0 text-green-800 mr-3'/>{client.contact_principal || "Non renseigné"}</p>
                </Tooltip>
                <Tooltip text='Adresse'>
                  <p className='flex p-2'><BuildingStorefrontIcon className='w-5 flex-shrink-0 text-green-800 mr-3'/>{client.adresse_site || "Non renseigné"}</p>
                </Tooltip>
                <Tooltip text='Email principal'>
                  <p className='flex p-2'><AtSymbolIcon className='w-5 flex-shrink-0 text-green-800 mr-3'/><a href={`mailto:${client.email_principal}`}>{client.email_principal || "Non renseigné"}</a></p>
                </Tooltip>
                <Tooltip text='Tel principal'>
                  <p className='flex p-2'><PhoneIcon className='w-5 flex-shrink-0 text-green-800 mr-3'/>{client.tel_principal || "Non renseigné"}</p>
                </Tooltip>
                <Tooltip text='Contact site'>
                  <p className='flex p-2'><UserCircleIcon className='w-5 flex-shrink-0 text-green-800 mr-3'/>{client.contact_site || "Non renseigné"}</p>
                </Tooltip>
                <Tooltip text={`Horaires du ${jourSemaine}`}>
                  <p className='flex p-2'><ClockIcon className='w-5 flex-shrink-0 text-green-800 mr-3'/>{horairesJour}</p>
                </Tooltip>
                <Tooltip text='Infos générales de collecte'>
                  <p className='flex p-2' style={{ whiteSpace: 'pre-line' }}><InformationCircleIcon className='w-5 flex-shrink-0 text-green-800 mr-3'/>{client.info_generale || "Non renseigné"}</p>
                </Tooltip>

                {isBefore(tourneeEntreprise.date, currentDate) ? (
                            <div className="rounded-lg outline outline-green-800 p-2">
                                <div className="flex">
                                    <ArchiveBoxIcon className='w-5 flex-shrink-0 text-green-800'/>
                                    <span className="semi-bold pl-2 flex">Seaux collectés <CheckIcon className="w-6  ml-2 text-green-800"></CheckIcon></span>
                                </div>
                                <div className="flex justify-center gap-3 flex-nowrap">
                                    <Tooltip text='Nombre de seaux de 5L collectés'>
                                        <div className='text-sm font-semibold flex-1 text-center rounded-full bg-white text-gray-800 p-1'>
                                            5L : {tourneeEntreprise.nb_seaux_effectif_5l > 0 ? tourneeEntreprise.nb_seaux_effectif_5l : client.nb_seaux_theorique_5l}
                                        </div>
                                    </Tooltip>
                                    <Tooltip text='Nombre de seaux de 22L collectés'>
                                        <div className='text-sm font-semibold flex-1 text-center rounded-full bg-white text-gray-800 p-1'>
                                            22L : {tourneeEntreprise.nb_seaux_effectif_22l > 0 ? tourneeEntreprise.nb_seaux_effectif_22l : client.nb_seaux_theorique_22l}
                                        </div>
                                    </Tooltip>
                                    <Tooltip text='Nombre de seaux de 120L collectés'>
                                        <div className='text-sm font-semibold flex-1 text-center rounded-full bg-white text-gray-800 p-1'>
                                            120L : {tourneeEntreprise.nb_seaux_effectif_120l > 0 ? tourneeEntreprise.nb_seaux_effectif_120l : client.nb_seaux_theorique_120l}
                                        </div>
                                    </Tooltip>
                                </div>
                            </div>
                        ) : (
                            <div className="rounded-lg outline outline-green-800 p-2">
                                <div className="flex">
                                    <ArchiveBoxIcon className='w-5 flex-shrink-0 text-green-800'/>
                                    <span className="semi-bold pl-2">Seaux à collecter</span>
                                </div>
                                <div className="flex justify-center gap-3 flex-nowrap">
                                    <Tooltip text='Nombre de seaux de 5L par collecte'>
                                        <div className='text-sm font-semibold flex-1 text-center rounded-full bg-white text-gray-800 p-1'>
                                            5L : {client.nb_seaux_theorique_5l}
                                        </div>
                                    </Tooltip>
                                    <Tooltip text='Nombre de seaux de 22L par collecte'>
                                        <div className='text-sm font-semibold flex-1 text-center rounded-full bg-white text-gray-800 p-1'>
                                            22L : {client.nb_seaux_theorique_22l}
                                        </div>
                                    </Tooltip>
                                    <Tooltip text='Nombre de seaux de 120L par collecte'>
                                        <div className='text-sm font-semibold flex-1 text-center rounded-full bg-white text-gray-800 p-1'>
                                            120L : {client.nb_seaux_theorique_120l}
                                        </div>
                                    </Tooltip>
                                </div>
                            </div>
                        )}
               
                 
               
                <Tooltip text='Commentaire du collecteur'>
                  <p className='flex p-2' style={{ whiteSpace: 'pre-line' }}>
                    <InformationCircleIcon className='w-5 flex-shrink-0 text-green-800 mr-3'/>{tourneeEntreprise.commentaire_collecteur || "Pas de commentaire"}
                  </p>
                </Tooltip>
              </div>

               {/* Zone à cocher pour définir si l'entreprise est ouverte */}
            <div className="flex items-center mt-4">
              <input
                type="checkbox"
                id="entreprise-ouverte"
                checked={isEntrepriseOuverte}
                onChange={handleCheckboxChange}
                className="mr-2"
              />
              <label htmlFor="entreprise-ouverte" className="text-sm">
                Entreprise est ouverte
              </label>
            </div>

          </div>
  
          <h2 className='text-center font-bold p-2'>Ajouter un commentaire sur la collecte</h2>
          <textarea
            className="w-full h-24 p-2 mb-4 border rounded-lg"
            value={commentaire}
            onChange={(e) => setCommentaire(e.target.value)}
            placeholder="Écrire un commentaire..."
          />
          <div className="flex justify-between">
            <div className="flex gap-2">
              <Tooltip text="Supprimer">
                   <TrashIcon className="w-6 h-6 text-black cursor-pointer" onClick={handleShowModal} />
              </Tooltip>
              {collecteurs.length > 1 && (
                <Tooltip text="Transférer vers un autre collecteur">
                  <ArrowsRightLeftIcon className="w-6 h-6 text-blue-600 cursor-pointer" onClick={handleShowTransferModal} />
                </Tooltip>
              )}
            </div>
            <DeleteTourneesEntreprise tourneeEntreprise = {tourneeEntreprise} isDeleteOpen={isModalOpen} onCloseDelete={handleCloseModal} raison_sociale = {client?.raison_sociale}/>
             <TransferTourneeEntreprise 
               tourneeEntreprise={tourneeEntreprise} 
               isTransferOpen={isTransferModalOpen} 
               onCloseTransfer={handleCloseTransferModal} 
               raison_sociale={client?.raison_sociale}
               collecteurs={collecteurs}
             />
            <div className="flex">
                <button className="mr-2 bg-green-800 text-white px-4 py-2 rounded-lg" onClick={saveCommentaire}>Enregistrer</button>
                <button className="bg-gray-300 text-black px-4 py-2 rounded-lg" onClick={onClose}>Fermer</button>
            </div>
          </div>
        </div>
      </div>
    );
  };


  export default InformationsTourneesEntreprise

  interface DeleteTourneesEntrepriseProps {
    isDeleteOpen: boolean;
    onCloseDelete: () => void;
    tourneeEntreprise: TourneeEntreprise;
    raison_sociale: string;
  }
  
  const DeleteTourneesEntreprise = ({ tourneeEntreprise, raison_sociale, isDeleteOpen, onCloseDelete }: DeleteTourneesEntrepriseProps) => {
    const { getAllFutureTourneeFromContext, isExceptionnal } = useTournee();
    const { getClientById } = useClientData();
    const [deleteOption, setDeleteOption] = useState<'unique' | 'multiple'>('unique');
    const refreshData = useRefreshData();
    if (!isDeleteOpen) {
      return null;
    }
  
    // Fonction qui supprime uniquement la tournée sélectionnée
    const deleteTourneeUnique = () => {
      deleteTourneeEntreprise(tourneeEntreprise.entreprise, tourneeEntreprise.tournee_id, tourneeEntreprise.collecteur_id);
    };


    // Ancienne fonction renommée pour supprimer la tournée + futures tournées
    const deleteTE = () => {
      const table_tournee_id: string[] = [`'${tourneeEntreprise.tournee_id}'`];
      if (!isExceptionnal(tourneeEntreprise.tournee_id)) {  
        getAllFutureTourneeFromContext(tourneeEntreprise).forEach((tournee) => {
          table_tournee_id.push(`'${tournee.tournee_id}'`);
        });
      }
      const joined_tournee_ids = table_tournee_id.join(',');
      deleteCurrentAndFutureTourneesEntreprise(tourneeEntreprise.entreprise, tourneeEntreprise.collecteur_id, joined_tournee_ids);
    };
  
    // En fonction de l'option choisie, on appelle la bonne fonction
    const handleDelete = () => {
      if (isExceptionnal(tourneeEntreprise.tournee_id)) {
        deleteTourneeUnique();
      } else {
        if (deleteOption === 'unique') {
          deleteTourneeUnique();
        } else {
          deleteTE();
        }
      }
      refreshData(); // Recharger les données
    };
  
    return (
      <div className="fixed z-10 inset-0 bg-black bg-opacity-50 flex items-center justify-center">
        <div className="relative bg-white p-6 rounded-lg max-w-lg w-full">
          <XMarkIcon className="w-6 h-6 text-black absolute top-2 right-2 cursor-pointer" onClick={onCloseDelete} />
          {isExceptionnal(tourneeEntreprise.tournee_id) ? (
            <div>
              <span>
                Supprimer la tournée entreprise de <strong>{raison_sociale}</strong> du <strong>{format(tourneeEntreprise.date, 'dd MMM yyyy', { locale: fr })}</strong> dans le planning ?
              </span>
            </div>
          ) : (
            <div>
              <span className="text-gray-700">
              <strong> Tournée du {format(tourneeEntreprise.date, 'dd MMM yyyy', { locale: fr })}<br/>
              Entreprise {getClientById(tourneeEntreprise.entreprise)?.raison_sociale}</strong> <br/>
               <span className="font-semibold text-red-800"> Voulez-vous supprimer </span>:<br/>
              </span>
              <div className="m-6">
                <label className="inline-flex items-center mr-4">
                  <input
                    type="radio"
                    className="form-radio"
                    name="deleteOption"
                    value="unique"
                    checked={deleteOption === 'unique'}
                    onChange={() => setDeleteOption('unique')}
                  />
                  <span className="ml-2">Uniquement cette tournée</span>
                </label>
                <label className="inline-flex items-center">
                  <input
                    type="radio"
                    className="form-radio"
                    name="deleteOption"
                    value="multiple"
                    checked={deleteOption === 'multiple'}
                    onChange={() => setDeleteOption('multiple')}
                  />
                  <span className="ml-2">
                    Cette tournée et les suivantes ({getAllFutureTourneeFromContext(tourneeEntreprise).length} éléments)
                  </span>
                </label>
              </div>
            </div>
          )}
          <div className="flex justify-end mt-5">
            <button className="mr-2 bg-orange-800 text-white px-4 py-2 rounded-lg" onClick={handleDelete}>Supprimer</button>
            <button className="bg-gray-300 text-black px-4 py-2 rounded-lg" onClick={onCloseDelete}>Fermer</button>
          </div>
        </div>
      </div>
    );
  };
  
  export { DeleteTourneesEntreprise };

  // Composant pour le transfert de tournée entreprise
   interface TransferTourneeEntrepriseProps {
     isTransferOpen: boolean;
     onCloseTransfer: () => void;
     tourneeEntreprise: TourneeEntreprise;
     raison_sociale: string;
     collecteurs: Collecteur[];
   }
  
   const TransferTourneeEntreprise = ({ 
     tourneeEntreprise, 
     raison_sociale, 
     isTransferOpen, 
     onCloseTransfer, 
     collecteurs
   }: TransferTourneeEntrepriseProps) => {
     const [collecteurDestination, setCollecteurDestination] = useState<string>('');
     const [isLoading, setIsLoading] = useState<boolean>(false);
     const [message, setMessage] = useState<string>('');
     const [transferOption, setTransferOption] = useState<'unique' | 'multiple'>('unique');
     const refreshData = useRefreshData();
     const { getAllFutureTourneeFromContext, isExceptionnal } = useTournee();

    if (!isTransferOpen) {
      return null;
    }

    // Filtrer les collecteurs pour exclure le collecteur actuel
    const collecteursDisponibles = collecteurs.filter(
      c => c.collecteur_id !== tourneeEntreprise.collecteur_id
    );

     const handleTransfer = async () => {
       if (!collecteurDestination) {
         setMessage('Veuillez sélectionner un collecteur de destination');
         return;
       }

       setIsLoading(true);
       setMessage('');

       try {
         // Pour les tournées exceptionnelles, toujours transférer uniquement cette tournée
         if (isExceptionnal(tourneeEntreprise.tournee_id)) {
           const result = await transfererTourneeEntreprise(
             tourneeEntreprise.entreprise,
             tourneeEntreprise.tournee_id,
             tourneeEntreprise.collecteur_id,
             collecteurDestination
           );

           if (result.success) {
             setMessage('Transfert effectué avec succès !');
             refreshData();
             setTimeout(() => {
               onCloseTransfer();
               setMessage('');
               setCollecteurDestination('');
             }, 1500);
           }
         } else {
           // Pour les tournées normales, gérer selon l'option choisie
           if (transferOption === 'unique') {
             // Transférer uniquement cette tournée
             const result = await transfererTourneeEntreprise(
               tourneeEntreprise.entreprise,
               tourneeEntreprise.tournee_id,
               tourneeEntreprise.collecteur_id,
               collecteurDestination
             );

             if (result.success) {
               setMessage('Transfert effectué avec succès !');
               refreshData();
               setTimeout(() => {
                 onCloseTransfer();
                 setMessage('');
                 setCollecteurDestination('');
               }, 1500);
             } else {
               setMessage(result.message || 'Erreur lors du transfert');
             }
           } else {
             // Transférer cette tournée et toutes les suivantes en batch
             const futureTournees = getAllFutureTourneeFromContext(tourneeEntreprise);
             const allTourneeIds = [tourneeEntreprise.tournee_id, ...futureTournees.map(t => t.tournee_id)];
             
             const result = await transfererTourneeEntrepriseBatch(
               tourneeEntreprise.entreprise,
               allTourneeIds,
               tourneeEntreprise.collecteur_id,
               collecteurDestination
             );

             if (result.success) {
               setMessage(result.message);
               refreshData();
               setTimeout(() => {
                 onCloseTransfer();
                 setMessage('');
                 setCollecteurDestination('');
               }, 1500);
             } else {
               setMessage(result.message || 'Erreur lors du transfert');
             }
           }
         }
       } catch (error) {
         console.error('Erreur lors du transfert:', error);
         setMessage(`Erreur lors du transfert: ${error instanceof Error ? error.message : 'Erreur inconnue'}`);
       } finally {
         setIsLoading(false);
       }
     };

    return (
      <div className="fixed z-10 inset-0 bg-black bg-opacity-50 flex items-center justify-center">
        <div className="relative bg-white p-6 rounded-lg max-w-lg w-full">
          <XMarkIcon className="w-6 h-6 text-black absolute top-2 right-2 cursor-pointer" onClick={onCloseTransfer} />
          
           <div className="mb-4">
             <h3 className="text-lg font-bold mb-2">Transférer la tournée</h3>
             <p className="text-gray-700 mb-4">
               <strong>Entreprise:</strong> {raison_sociale}<br/>
               <strong>Date:</strong> {format(tourneeEntreprise.date, 'dd MMM yyyy', { locale: fr })}
             </p>
             
             {/* Options de transfert pour les tournées normales */}
             {!isExceptionnal(tourneeEntreprise.tournee_id) && (
               <div className="mb-4 p-3 bg-gray-50 rounded-lg">
                 <p className="text-sm font-medium text-gray-700 mb-2">Options de transfert :</p>
                 <div className="space-y-2">
                   <label className="inline-flex items-center">
                     <input
                       type="radio"
                       className="form-radio"
                       name="transferOption"
                       value="unique"
                       checked={transferOption === 'unique'}
                       onChange={() => setTransferOption('unique')}
                     />
                     <span className="ml-2 text-sm">Uniquement cette tournée</span>
                   </label>
                   <label className="inline-flex items-center">
                     <input
                       type="radio"
                       className="form-radio"
                       name="transferOption"
                       value="multiple"
                       checked={transferOption === 'multiple'}
                       onChange={() => setTransferOption('multiple')}
                     />
                     <span className="ml-2 text-sm">
                       Cette tournée et les suivantes ({getAllFutureTourneeFromContext(tourneeEntreprise).length} tournées)
                     </span>
                   </label>
                 </div>
               </div>
             )}
           </div>

          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Collecteur de destination:
            </label>
            <select
              value={collecteurDestination}
              onChange={(e) => setCollecteurDestination(e.target.value)}
              className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              disabled={isLoading}
            >
              <option value="">Sélectionner un collecteur</option>
              {collecteursDisponibles.map((collecteur) => (
                <option key={collecteur.collecteur_id} value={collecteur.collecteur_id}>
                  {collecteur.nom}
                </option>
              ))}
            </select>
          </div>

          {message && (
            <div className={`mb-4 p-3 rounded-lg ${
              message.includes('succès') 
                ? 'bg-green-100 text-green-800' 
                : 'bg-red-100 text-red-800'
            }`}>
              {message}
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button 
              className="bg-gray-300 text-black px-4 py-2 rounded-lg disabled:opacity-50" 
              onClick={onCloseTransfer}
              disabled={isLoading}
            >
              Annuler
            </button>
            <button 
              className="bg-blue-600 text-white px-4 py-2 rounded-lg disabled:opacity-50" 
              onClick={handleTransfer}
              disabled={isLoading || !collecteurDestination}
            >
              {isLoading ? 'Transfert en cours...' : 'Transférer'}
            </button>
          </div>
        </div>
      </div>
    );
  };
  
  export { TransferTourneeEntreprise };
  
