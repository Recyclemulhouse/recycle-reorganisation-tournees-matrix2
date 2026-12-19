'use client';
import { useEffect, useState } from 'react';
import SwaggerUI from 'swagger-ui-react';
import 'swagger-ui-react/swagger-ui.css';

export default function ApiDocsPage() {
    const [spec, setSpec] = useState(null);

    useEffect(() => {
        fetch('/api/swagger')
            .then(r => r.json())
            .then(setSpec);
    }, []);

    if (!spec) return (
        <div className="flex items-center justify-center min-h-screen">
            <p className="text-gray-500">Chargement de la documentation...</p>
        </div>
    );

    return (
        <div className="min-h-screen bg-white">
            <SwaggerUI spec={spec} />
        </div>
    );
}