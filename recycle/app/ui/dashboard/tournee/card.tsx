import { ClientData } from '@/app/lib/definition';

import React, { useRef } from 'react';
import { useDrag } from 'react-dnd';
import Tooltip from '../tooltip';

interface CardProps {
    client: ClientData;
    
}

const Card = ({ client}: CardProps) => {
    
    const dropRef = useRef<HTMLDivElement>(null);useRef

    const [{ isDragging }, drag] = useDrag(() => ({
        type: 'CLIENT',
        item: { client },

        collect: (monitor) => {
           
            return {
                isDragging: !!monitor.isDragging(),
            };
        },
    }), [client]);

    drag(dropRef)

    return (
        <div
            ref={dropRef}
            className={`flex-1 h-[80px] text-center cursor-grab my-5 py-2 px-4 bg-green-800 text-white rounded-md overflow-hidden   ${isDragging ? 'opacity-50' : 'opacity-100'}`}
        >
                {client.raison_sociale.charAt(0).toUpperCase() + client.raison_sociale.slice(1).toLowerCase()}
        </div>
    );
};

export default Card;
