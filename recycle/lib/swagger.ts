import { createSwaggerSpec } from 'next-swagger-doc';

export const getApiDocs = () => {
    return createSwaggerSpec({
        apiFolder: 'app/api',
        definition: {
            openapi: '3.0.0',
            info: {
                title: 'RecycleDashboard API',
                version: '1.0.0',
                description: 'API redistribution et planning redistribution — Borée',
            },
            tags: [
                { name: 'Redistribution', description: 'Endpoints page /redistribution' },
                { name: 'Planning Redistribution', description: 'Endpoints page /planning-redistribution' },
            ],
        },
    });
};