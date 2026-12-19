'use client';
import React, { useState } from 'react';
import type { PublicUser } from '@/app/lib/definition';
import { PencilSquareIcon, EyeIcon, EyeSlashIcon, TrashIcon, UserIcon } from '@heroicons/react/24/outline';
import { updateUserClient, deleteUserClient } from '@/app/lib/client/usersApi';
import { usePublicUsers } from '@/app/contexte/publicUserContexte';

interface UserCardProps {
  user: PublicUser;
  onUserUpdated?: () => void;
}

const UserCard = ({ user, onUserUpdated }: UserCardProps) => {
  const [isEditing, setIsEditing] = useState(false);
  const [editedUser, setEditedUser] = useState({ ...user });
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const { refreshUsers } = usePublicUsers();

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setEditedUser({ ...editedUser, [e.target.name]: e.target.value });
  };

  const handleEditClick = () => {
    setIsEditing(true);
    setError(null);
    setSuccess(null);
  };

  const handleCancel = () => {
    setIsEditing(false);
    setEditedUser({ ...user });
    setPassword('');
    setConfirmPassword('');
    setPasswordError('');
    setError(null);
    setSuccess(null);
  };

  const handleSave = () => {
    if (password && password.length < 6) {
      setPasswordError('Le mot de passe doit contenir au moins 6 caractères.');
      return;
    }
    if (password && password !== confirmPassword) {
      setPasswordError('Les mots de passe ne correspondent pas.');
      return;
    }
    
    setIsModalOpen(true);
  };

  const confirmSave = async () => {
    setIsLoading(true);
    setError(null);
    setSuccess(null);


    try {
      const result = await updateUserClient({
        id: editedUser.id,
        name: editedUser.name,
        email: editedUser.email,  
        role: editedUser.role as 'gestionnaire' | 'collecteur',
        password: password ? password : undefined,
      });
      
      if (result.error) {
        setError(result.error);
      } else {
        setSuccess(result.success || 'Utilisateur modifié avec succès');
        setIsEditing(false);
        setPassword('');
        setConfirmPassword('');
        setPasswordError('');
        await refreshUsers(); // Rafraîchir les données
        onUserUpdated?.();
      }
    } catch (err) {
      setError('Une erreur inattendue est survenue');
    } finally {
      setIsLoading(false);
      setIsModalOpen(false);
    }
  };

  const handleDelete = async () => {
    setIsLoading(true);
    setError(null);

      try {
        const result = await deleteUserClient(user.id);
      
      if (result.error) {
        setError(result.error);
      } else {
        setSuccess(result.success || 'Utilisateur supprimé avec succès');
        await refreshUsers(); // Rafraîchir les données
        onUserUpdated?.();
      }
    } catch (err) {
      setError('Une erreur inattendue est survenue');
    } finally {
      setIsLoading(false);
      setIsDeleteModalOpen(false);
    }
  };

  return (
    <div className='relative border-2 border-gray-200 p-4 m-4 text-sm max-w-md shadow-lg rounded-lg bg-white'>
      <div className="flex justify-between items-start mb-4">
        <div className="flex items-center space-x-2">
          <UserIcon className="w-6 h-6 text-green-600" />
          <span className={`px-2 py-1 rounded-full text-xs font-semibold ${
            user.role === 'gestionnaire' 
              ? 'bg-purple-100 text-purple-800' 
              : 'bg-blue-100 text-blue-800'
          }`}>
            {user.role}
          </span>
        </div>
        
        <div className="flex space-x-2">
          <button
            onClick={handleEditClick}
            className='text-gray-500 hover:text-blue-600 transition'
            title="Modifier"
          >
            <PencilSquareIcon className='w-5 h-5' />
          </button>
          <button
            onClick={() => setIsDeleteModalOpen(true)}
            className='text-gray-500 hover:text-red-600 transition'
            title="Supprimer"
          >
            <TrashIcon className='w-5 h-5' />
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded mb-3">
          {error}
        </div>
      )}

      {success && (
        <div className="bg-green-50 border border-green-200 text-green-700 px-3 py-2 rounded mb-3">
          {success}
        </div>
      )}
      
      <div className="space-y-3">
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Nom</label>
          <input
            type='text'
            name='name'
            value={editedUser.name}
            onChange={handleChange}
            disabled={!isEditing}
            className={`w-full p-2 border rounded-md text-sm ${
              isEditing 
                ? 'border-blue-500 bg-white' 
                : 'border-gray-300 bg-gray-50'
            }`}
          />
        </div>
        
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Email</label>
          <input
            type='email'
            name='email'
            value={editedUser.email}
            onChange={handleChange}
            disabled={!isEditing}
            className={`w-full p-2 border rounded-md text-sm ${
              isEditing 
                ? 'border-blue-500 bg-white' 
                : 'border-gray-300 bg-gray-50'
            }`}
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Rôle</label>
          <select
            name='role'
            value={editedUser.role}
            onChange={handleChange}
            disabled={!isEditing}
            className={`w-full p-2 border rounded-md text-sm ${
              isEditing 
                ? 'border-blue-500 bg-white' 
                : 'border-gray-300 bg-gray-50'
            }`}
          >
            <option value="collecteur">Collecteur</option>
            <option value="gestionnaire">Gestionnaire</option>
          </select>
        </div>

        {isEditing && (
          <div className='mt-4 space-y-3'>
            <p className='font-semibold text-gray-700 text-sm'>Modifier le mot de passe (optionnel)</p>

            <div className='relative'>
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder='Nouveau mot de passe'
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className='w-full p-2 border rounded-md border-gray-300 pr-10 text-sm'
              />
              <button
                type='button'
                onClick={() => setShowPassword(!showPassword)}
                className='absolute right-3 top-2.5 text-gray-500 hover:text-gray-700'
              >
                {showPassword ? <EyeSlashIcon className='w-4 h-4' /> : <EyeIcon className='w-4 h-4' />}
              </button>
            </div>

            <div className='relative'>
              <input
                type={showConfirmPassword ? 'text' : 'password'}
                placeholder='Confirmer le mot de passe'
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className='w-full p-2 border rounded-md border-gray-300 pr-10 text-sm'
              />
              <button
                type='button'
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                className='absolute right-3 top-2.5 text-gray-500 hover:text-gray-700'
              >
                {showConfirmPassword ? <EyeSlashIcon className='w-4 h-4' /> : <EyeIcon className='w-4 h-4' />}
              </button>
            </div>

            {passwordError && <p className='text-red-500 text-xs'>{passwordError}</p>}
          </div>
        )}

        {isEditing && (
          <div className="flex space-x-2 pt-2">
            <button
              onClick={handleCancel}
              className='flex-1 px-3 py-2 bg-gray-200 text-gray-700 rounded-md hover:bg-gray-300 transition-colors text-sm'
            >
              Annuler
            </button>
            <button
              onClick={handleSave}
              disabled={isLoading || (password !== '' && (!confirmPassword || password !== confirmPassword))}
              className={`flex-1 px-3 py-2 rounded-md transition-colors text-sm ${
                isLoading || (password !== '' && (!confirmPassword || password !== confirmPassword))
                  ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                  : 'bg-green-600 text-white hover:bg-green-700'
              }`}
            >
              {isLoading ? 'Enregistrement...' : 'Enregistrer'}
            </button>
          </div>
        )}
      </div>

      {isModalOpen && (
        <Modal
          title='Confirmer les modifications'
          message='Êtes-vous sûr de vouloir enregistrer ces changements ?'
          onConfirm={confirmSave}
          onCancel={() => setIsModalOpen(false)}
          isLoading={isLoading}
        />
      )}

      {isDeleteModalOpen && (
        <Modal
          title='Confirmer la suppression'
          message={`Êtes-vous sûr de vouloir supprimer l'utilisateur "${user.name}" ? Cette action est irréversible.`}
          onConfirm={handleDelete}
          onCancel={() => setIsDeleteModalOpen(false)}
          isLoading={isLoading}
          confirmText="Supprimer"
          confirmColor="red"
        />
      )}
    </div>
  );
};

export default UserCard;

interface ModalProps {
  title: string;
  message: string;
  onConfirm: () => void;
  onCancel: () => void;
  isLoading?: boolean;
  confirmText?: string;
  confirmColor?: string;
}

export const Modal = ({ 
  title, 
  message, 
  onConfirm, 
  onCancel, 
  isLoading = false,
  confirmText = "Confirmer",
  confirmColor = "blue"
}: ModalProps) => {
  const getButtonColor = () => {
    switch (confirmColor) {
      case 'red':
        return 'bg-red-500 hover:bg-red-600';
      case 'green':
        return 'bg-green-500 hover:bg-green-600';
      default:
        return 'bg-blue-500 hover:bg-blue-600';
    }
  };

  return (
    <div className='fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50'>
      <div className='bg-white p-6 rounded-lg shadow-lg max-w-sm w-full'>
        <h2 className='text-lg font-bold mb-4'>{title}</h2>
        <p className='mb-4'>{message}</p>
        <div className='flex justify-end gap-2'>
          <button
            onClick={onCancel}
            disabled={isLoading}
            className='px-4 py-2 bg-gray-300 rounded hover:bg-gray-400 transition disabled:opacity-50'
          >
            Annuler
          </button>
          <button
            onClick={onConfirm}
            disabled={isLoading}
            className={`px-4 py-2 text-white rounded transition disabled:opacity-50 ${getButtonColor()}`}
          >
            {isLoading ? 'Chargement...' : confirmText}
          </button>
        </div>
      </div>
    </div>
  );
};