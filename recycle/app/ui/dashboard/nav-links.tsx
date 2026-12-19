'use client'
import {
  UserGroupIcon,
  HomeIcon,
  DocumentDuplicateIcon,
  Cog6ToothIcon,
  NewspaperIcon,
  MapPinIcon,
  TruckIcon,
  ArrowPathIcon,
  CalendarDaysIcon,
} from '@heroicons/react/24/outline';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import clsx from 'clsx';
import { useAuth } from '@/app/lib/hooks/useAuth';

function normalizeRole(role: string | undefined): 'gestionnaire' | 'collecteur' | undefined {
  if (!role) return undefined;
  const normalized = role.trim().toLowerCase();
  if (normalized === 'gestionnaire' || normalized === 'collecteur') {
    return normalized as 'gestionnaire' | 'collecteur';
  }
  return undefined;
}

const links = [
  { name: 'Accueil',                  href: '/dashboard',                         icon: HomeIcon                                        },
  { name: 'Gestion tournées',         href: '/dashboard/tournee',                 icon: DocumentDuplicateIcon                           },
  { name: 'Planning redistribution', href: '/planning-redistribution', icon: CalendarDaysIcon, requiredRole: 'gestionnaire' as const },
  { name: 'Clients',                  href: '/dashboard/clients',                 icon: UserGroupIcon                                   },
  { name: 'Redistribution',           href: '/redistribution',                    icon: ArrowPathIcon,    requiredRole: 'gestionnaire' as const },
  { name: 'Map',                      href: '/dashboard/map',                     icon: MapPinIcon                                      },
  { name: 'Logs',                     href: '/dashboard/logs',                    icon: NewspaperIcon                                   },
  { name: 'Espace Collecteur',        href: '/collecteur',                        icon: TruckIcon,        requiredRole: 'gestionnaire' as const },
  { name: 'Paramètres',               href: '/dashboard/parametres',              icon: Cog6ToothIcon,    requiredRole: 'gestionnaire' as const },
];

export default function NavLinks() {
  const pathname = usePathname();
  const { user } = useAuth();

  const filteredLinks = links.filter(link => {
    if (link.requiredRole) {
      const userRoleNormalized     = normalizeRole(user?.role);
      const requiredRoleNormalized = normalizeRole(link.requiredRole);
      return userRoleNormalized === requiredRoleNormalized;
    }
    return true;
  });

  return (
      <>
        {filteredLinks.map((link) => {
          const LinkIcon = link.icon;
          return (
              <Link
                  key={link.name}
                  href={link.href}
                  className={clsx(
                      'flex h-[48px] grow items-center justify-center gap-2 rounded-md border-2 border-transparent bg-gray-300 p-3 text-sm font-lg transition-all hover:border-orange-200 hover:scale-105 md:flex-none md:justify-start md:p-2 md:px-3',
                      { 'bg-green-800 text-white': pathname === link.href },
                  )}
              >
                <LinkIcon className="w-6" />
                <p className="hidden md:block">{link.name}</p>
              </Link>
          );
        })}
      </>
  );
}