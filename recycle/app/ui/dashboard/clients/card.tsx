import React, { useState } from 'react';
import type { ClientData } from '@/app/lib/definition';
import Breadcrumbs from './breadcrumbs'; 
import { UserCircleIcon, AtSymbolIcon, PhoneIcon, InformationCircleIcon, PencilSquareIcon, BuildingStorefrontIcon, ArchiveBoxIcon, BriefcaseIcon, ArrowLongRightIcon, SunIcon, MoonIcon, KeyIcon } from '@heroicons/react/24/outline';
import EditCard from './editCard';
import { useDate } from '@/app/contexte/dateContexte';
import Tooltip from '../tooltip';
import { useClientData } from '@/app/contexte/clientDataContexte';
import { unarchiveEntreprise } from '@/app/lib/actionsClients';
import { Dialog, DialogActions, DialogTitle, Button} from '@mui/material';


const Card = ({ client }: { client: ClientData }) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const { formatDate } = useDate();
  const { getDisponibilitesByEntreprise } = useClientData();
   const [isUnarchivedOpen, setIsUnarchivedOpen] = useState(false);

   const unarchived = async () => {
   await unarchiveEntreprise(client.entreprise);
   setIsUnarchivedOpen(false);
   }

  const handleClick = () => {
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
  };
  
  const disponibilites = getDisponibilitesByEntreprise(client.entreprise);

  

  return (
    <div className='border-2 border-solid border-gray-200 p-4 m-4 text-sm max-w-md shadow-lg overflow-x-hidden'>
      {client.archived ?
      <div className="flex justify-end">
        <ArchiveBoxIcon  
        className="w-5 flex-shrink-0 cursor-pointer transition-transform duration-200 hover:scale-110" 
        onClick={() => setIsUnarchivedOpen(true)}
        />
      </div>
      :
      <div className="flex justify-end">
        <PencilSquareIcon 
          className="w-5 flex-shrink-0 cursor-pointer transition-transform duration-200 hover:scale-110"
          onClick={handleClick} 
        />
      </div>
      } 
      <h1 className={`text-center tracking-wider font-bold p-2 ${client.archived ? 'bg-gray-500' : 'bg-green-800'} text-white rounded-md`}>{client.raison_sociale}</h1>
      <Breadcrumbs client={client} />
      <span className="text-xs ml-2">Date d&apos;installation : {formatDate(client.date_installation)}</span>
      <h2 className='text-center font-bold p-2 bg-gray-200 rounded-md '>Contact Principal</h2>
      <div className='p-2'>
        <Tooltip text='Contact principal'>
          <p className='flex'><UserCircleIcon className='w-5 flex-shrink-0 text-green-800 mr-3'/>{client.contact_principal || "Non renseigné"}  <ArrowLongRightIcon className="ml-4 w-5" /><span className='ml-4 font-semibold'>{client.role_contact_principal}</span></p>
        </Tooltip>
        <Tooltip text='Email principal'>
          <p className='flex'><AtSymbolIcon className='w-5 flex-shrink-0 text-green-800 mr-3'/><a href={`mailto:${client.email_principal}`}>{client.email_principal || "Non renseigné"}</a></p>
        </Tooltip>
        <Tooltip text='Tel principal'>
          <p className='flex'><PhoneIcon className='w-5 flex-shrink-0 text-green-800 mr-3'/>{client.tel_principal || "Non renseigné"}</p>
        </Tooltip>
        <Tooltip text='Adresse'>
          <p className='flex'><BuildingStorefrontIcon className='w-5 flex-shrink-0 text-green-800 mr-3'/>{client.adresse_site || "Non renseigné"}</p>
        </Tooltip>
          {!client.adresse_lat && (
            <div className="mt-2 flex items-center bg-yellow-100 border-l-4 border-yellow-500 text-yellow-800 text-xs px-3 py-2 rounded">
              <InformationCircleIcon className="w-4 h-4 mr-2" />
              Adresse géographique non renseignée — veuillez la positionner sur la carte.
            </div>
          )}
      </div>
      <h2 className='text-center font-bold p-2 bg-gray-200 rounded-md'>Facturation</h2>
      <div className='p-2'>
        <Tooltip text='Contact facturation'>
          <p className='flex'><UserCircleIcon className='w-5 flex-shrink-0 text-green-800 mr-3'/>{client.contact_facturation || "Non renseigné"}</p>
        </Tooltip>
        <Tooltip text='Tel facturation'>
          <p className='flex'><PhoneIcon className='w-5 flex-shrink-0 text-green-800 mr-3'/>{client.tel_facturation || "Non renseigné"}</p>
        </Tooltip>
        <Tooltip text='Email facturation'>
          <p className='flex'><AtSymbolIcon className='w-5 flex-shrink-0 text-green-800 mr-3'/><a href={`mailto:${client.email_facturation}`}>{client.email_facturation || "Non renseigné"}</a></p>
        </Tooltip>
        <Tooltip text='adresse facturation'>
          <p className='flex'><BuildingStorefrontIcon className='w-5 flex-shrink-0 text-green-800 mr-3'/>{client.adresse_facturation || "Non renseigné"}</p>
        </Tooltip>
        <Tooltip text='Infos facturation'>
          <p className='flex'><InformationCircleIcon className='w-5 flex-shrink-0 text-green-800 mr-3'/>{client.info_facturation || "Non renseigné"}</p>
        </Tooltip>
      </div>
      <h2 className='text-center font-bold p-2 bg-gray-200 rounded-md '>Sur Site</h2>
      <div className='p-2'>
      <Tooltip text='Contact site'>
          <p className='flex'><UserCircleIcon className='w-5 flex-shrink-0 text-green-800 mr-3'/>{client.contact_site || "Non renseigné"}</p>
        </Tooltip>
        <Tooltip text='Tel contact site'>
          <p className='flex'><PhoneIcon className='w-5 flex-shrink-0 text-green-800 mr-3'/>{client.tel_contact_site || "Non renseigné"}</p>
        </Tooltip>
        <Tooltip text='Acces site'>
          <p className='flex'><KeyIcon className='w-5 flex-shrink-0 text-green-800 mr-3'/>{client.acces || "Non renseigné"}</p>
        </Tooltip>
        <Tooltip text='Infos générales de collecte'>
          <p className='flex'  style={{ whiteSpace: 'pre-line' }}><InformationCircleIcon className='w-5 flex-shrink-0 text-green-800 mr-3'/>{client.info_generale || "Non renseigné"}</p>
        </Tooltip>
         {/* Affichage des disponibilités */}
         <div className="p-2">
          {disponibilites && disponibilites.length > 0 ? (
            (() => {
              const joursAvecHoraires = disponibilites.filter(disponibilite => 
                (disponibilite.matin_debut && disponibilite.matin_fin) ||
                (disponibilite.apresmidi_debut && disponibilite.apresmidi_fin)
              );

              return joursAvecHoraires.length > 0 ? (
                joursAvecHoraires.map((disponibilite, index) => (
                  <div key={index} className="mb-2">
                    <h3 className=" capitalize text-sm"><span className="text-2xl">•</span> {disponibilite.jour}</h3>
                    <div className="flex flex-wrap gap-2">
                      {disponibilite.matin_debut && disponibilite.matin_fin && (
                        <span className=" px-2 py-1 rounded-md flex items-center">
                          <Tooltip text='Matin'>
                            <SunIcon className="w-5 h-5 mr-1 text-green-800 " /> {disponibilite.matin_debut} - {disponibilite.matin_fin}
                          </Tooltip>
                        </span>
                      )}
                      {disponibilite.apresmidi_debut && disponibilite.apresmidi_fin && (
                        <span className=" px-2 py-1 rounded-md flex items-center">
                          <Tooltip text='Après-Midi'>
                            <MoonIcon className="w-5 h-5 mr-1 text-green-800" /> {disponibilite.apresmidi_debut} - {disponibilite.apresmidi_fin}
                          </Tooltip>
                        </span>
                      )}
                    </div>
                  </div>
                ))
              ) : (
                <p>Aucun horaire renseigné.</p>
              );
            })()
          ) : (
            <p>Aucun horaire renseigné.</p>
          )}
        </div>
      </div>
      <h2 className='text-center font-bold p-2 bg-gray-200 rounded-md '>Seaux par collecte</h2>
      <div className='p-2'>
        <Tooltip text='Nombre de seaux de 5L par collecte'>
          <p className='flex'><ArchiveBoxIcon className='w-5 flex-shrink-0 text-green-800 mr-3'/>5l:  {client.nb_seaux_theorique_5l || 0}</p>
        </Tooltip>
        <Tooltip text='Nombre de seaux de 22L par collecte'>
          <p className='flex'><ArchiveBoxIcon className='w-5 flex-shrink-0 text-green-800 mr-3'/>22l:   {client.nb_seaux_theorique_22l || 0}</p>
        </Tooltip>
        <Tooltip text='Nombre de seaux de 120L par collecte'>
          <p className='flex'><ArchiveBoxIcon className='w-5 flex-shrink-0 text-green-800 mr-3'/>120l:  {client.nb_seaux_theorique_120l || 0}</p>
        </Tooltip>
        <Tooltip text='CA théorique par tournée'>
          <p className='flex font-bold m-auto pt-3'><BriefcaseIcon className='w-5 flex-shrink-0 text-green-800 mr-3'/>CA : {client.chiffre_affaire_theorique || 0}€</p>
        </Tooltip>
      </div>
      <EditCard key={client.entreprise} client={client} isOpen={isModalOpen} onClose={handleCloseModal} />
       <Dialog open={isUnarchivedOpen} onClose={() => setIsUnarchivedOpen(false)}>
                  <DialogTitle>Désarchiver l&apos;entreprise {client.raison_sociale} ?</DialogTitle>
                  <DialogActions>
                    <Button onClick={() => setIsUnarchivedOpen(false)} color="primary">Annuler</Button>
                    <Button onClick={unarchived} color="error">Désarchiver</Button>
                  </DialogActions>
                </Dialog>
    </div>
  );
};

export default Card;
