'use client';

import {
  AtSymbolIcon,
  KeyIcon,
  ExclamationCircleIcon,
} from '@heroicons/react/24/outline';
import { ArrowRightIcon } from '@heroicons/react/20/solid';
import { useState } from 'react';
import { authenticate } from '@/app/lib/actionsAuth';

export default function LoginForm() {
  const [errorMessage, setErrorMessage] = useState<string | undefined>(undefined);
  const [isPending, setIsPending] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsPending(true);
    setErrorMessage(undefined);

    const formData = new FormData(e.currentTarget);

    try {
      const result = await authenticate(errorMessage, formData);

      if (result?.startsWith('__REDIRECT__')) {
        // Connexion réussie → full page reload pour charger les données du layout
        const url = result.replace('__REDIRECT__', '');
        window.location.href = url;
        return; // Ne pas remettre isPending à false, on quitte la page
      }

      if (result) {
        setErrorMessage(result);
      }
    } catch (error: any) {
      setErrorMessage('Une erreur inattendue est survenue.');
    } finally {
      setIsPending(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div className="rounded-lg bg-white p-8 shadow-lg">
        <h1 className="mb-6 text-2xl font-semibold text-gray-800">
          Connectez-vous pour continuer
        </h1>
        <div className="space-y-4">
          {/* Champ Email */}
          <div>
            <label
              className="mb-2 block text-sm font-medium text-gray-700"
              htmlFor="email"
            >
              Adresse email
            </label>
            <div className="relative">
              <input
                className="peer block w-full rounded-md border border-gray-300 bg-gray-50 py-2 pl-10 pr-3 text-sm text-gray-800 placeholder-gray-500 focus:border-green-600 focus:ring-green-600"
                id="email"
                type="email"
                name="email"
                placeholder="Entrez votre adresse email"
                required
              />
              <AtSymbolIcon className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-500 peer-focus:text-green-600" />
            </div>
          </div>
          {/* Champ Mot de passe */}
          <div>
            <label
              className="mb-2 block text-sm font-medium text-gray-700"
              htmlFor="password"
            >
              Mot de passe
            </label>
            <div className="relative">
              <input
                className="peer block w-full rounded-md border border-gray-300 bg-gray-50 py-2 pl-10 pr-3 text-sm text-gray-800 placeholder-gray-500 focus:border-green-600 focus:ring-green-600"
                id="password"
                type="password"
                name="password"
                placeholder="Entrez votre mot de passe"
                required
                minLength={6}
              />
              <KeyIcon className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-500 peer-focus:text-green-600" />
            </div>
          </div>
        </div>
        <button
          type="submit"
          disabled={isPending}
          className={`mt-4 w-full flex items-center justify-center rounded-md py-2 text-sm font-medium text-white shadow-md ${
            isPending
              ? 'bg-gray-500 cursor-not-allowed'
              : 'bg-green-600 hover:bg-green-700 focus:ring-2 focus:ring-green-500 focus:ring-offset-2'
          }`}
        >
          {isPending ? 'Connexion...' : 'Se connecter'}
          <ArrowRightIcon className="ml-2 h-5 w-5 text-white" />
        </button>
        {errorMessage && (
          <div className="mt-4 flex items-center text-sm text-red-500">
            <ExclamationCircleIcon className="h-5 w-5 mr-2" />
            {errorMessage}
          </div>
        )}
      </div>
    </form>
  );
}
