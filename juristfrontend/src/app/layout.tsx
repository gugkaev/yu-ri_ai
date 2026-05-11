import './globals.css';
import { Metadata } from 'next';
import React from 'react';
import { AuthProvider } from '@/context/AuthContext';

export const metadata: Metadata = {
    title: 'YU-RI',
    description: 'YU-RI platform',
};

export default function RootLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <html lang="ru">
            <head>
                <link rel="icon" href="/favicon.ico" sizes="any" />
                <link rel="icon" type="image/svg+xml" href="/favicon/favicon.svg" />
            </head>
            <body>
                <AuthProvider>
                    {children}
                </AuthProvider>
            </body>
        </html>
    );
}
