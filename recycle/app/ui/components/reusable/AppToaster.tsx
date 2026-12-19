'use client'

import { Toaster } from 'react-hot-toast'

export function AppToaster() {
  return (
    <Toaster
      position="top-right"
      toastOptions={{
        duration: 5000,
        success: {
          duration: 5000,
          style: {
            background: '#16a34a',
            color: '#ffffff',
          },
          iconTheme: {
            primary: '#ffffff',
            secondary: '#16a34a',
          },
        },
        error: {
          duration: 5000,
          style: {
            background: '#dc2626',
            color: '#ffffff',
          },
          iconTheme: {
            primary: '#ffffff',
            secondary: '#dc2626',
          },
        },
      }}
    />
  )
}
