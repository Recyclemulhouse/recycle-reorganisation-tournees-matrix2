'use client';
import { TourneeEntreprise } from '@/app/lib/definition';
import { useClientData } from '@/app/contexte/clientDataContexte';
import { ExclamationTriangleIcon, ChatBubbleBottomCenterIcon } from '@heroicons/react/24/outline';
import { useDrag } from 'react-dnd';
import { useRef, useEffect } from 'react';

interface ClientItemProps {
    tourneeEntreprise: TourneeEntreprise;
    isNew?: boolean;
    isHighlighted?: boolean;
}

export function ClientItem({ tourneeEntreprise, isNew, isHighlighted }: ClientItemProps) {
    const { getClientById } = useClientData();
    const client = getClientById(tourneeEntreprise.entreprise);
    const dragRef = useRef<HTMLDivElement>(null);

    const [{ isDragging }, drag] = useDrag(() => ({
        type: 'TOURNEE_ENTREPRISE',
        item: { tourneeEntreprise },
        collect: (monitor) => ({ isDragging: !!monitor.isDragging() }),
    }), [tourneeEntreprise]);

    drag(dragRef);

    useEffect(() => {
        if (isHighlighted && dragRef.current) {
            setTimeout(() => {
                dragRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }, 100);
        }
    }, [isHighlighted]);

    return (
        <div
            id={`client-${tourneeEntreprise.entreprise}`}
            ref={dragRef}
            className={`
        flex items-center gap-2 px-3 py-2 rounded-lg border text-sm cursor-grab transition-all duration-300
        ${isDragging ? 'opacity-40 scale-95' : 'opacity-100'}
        ${!tourneeEntreprise.is_entreprise_ouverte ? 'bg-gray-100 text-gray-400 line-through border-gray-200' : ''}
        ${isHighlighted ? 'ring-2 ring-yellow-400 bg-yellow-50 z-10 scale-[1.02]' : isNew ? 'bg-blue-50 border-blue-200 text-blue-800' : 'bg-white border-gray-200'}
        ${tourneeEntreprise.commentaire_collecteur && tourneeEntreprise.is_entreprise_ouverte ? 'border-orange-400' : ''}
      `}
        >
            {isNew && (
                <span className="shrink-0 text-[10px] font-bold bg-blue-500 text-white px-1.5 py-0.5 rounded-full">
          NEW
        </span>
            )}
            <span className="flex-1 truncate font-medium">
        {client?.raison_sociale ?? tourneeEntreprise.entreprise}
      </span>
            <div className="flex items-center gap-1 shrink-0">
                {tourneeEntreprise.commentaire_collecteur && (
                    <ChatBubbleBottomCenterIcon className="w-4 h-4 text-orange-400" />
                )}
                {!tourneeEntreprise.is_entreprise_ouverte && (
                    <ExclamationTriangleIcon className="w-4 h-4 text-gray-400" />
                )}
            </div>
        </div>
    );
}