'use client';

import { PublicUser } from '@/app/lib/definition';
import React, { useState, useEffect } from 'react';
import UserCard from './userCards';
import { usePublicUsers } from '@/app/contexte/publicUserContexte';
import { PlusIcon } from '@heroicons/react/24/outline';
import CreateUserModal from './CreateUserModal';

const UsersTable = () => {
  const { users } = usePublicUsers();
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  return (
    <div className="space-y-6">
      {/* En-tête avec bouton de création */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-xl font-semibold text-gray-900">Gestion des utilisateurs</h2>
          <p className="text-gray-600">Gérez les comptes utilisateurs de l&apos;application</p>
        </div>
        <button
          onClick={() => setIsCreateModalOpen(true)}
          className="inline-flex items-center px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors"
        >
          <PlusIcon className="h-5 w-5 mr-2" />
          Nouvel utilisateur
        </button>
      </div>

      {/* Grille des utilisateurs */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {users.map((user: PublicUser) => (
          <UserCard key={user.id} user={user} />
        ))}
      </div>

      {/* Modal de création */}
      {isCreateModalOpen && (
        <CreateUserModal
          isOpen={isCreateModalOpen}
          onClose={() => setIsCreateModalOpen(false)}
          onUserCreated={() => {
            setIsCreateModalOpen(false);
          }}
        />
      )}
    </div>
  );
};

export default UsersTable;
