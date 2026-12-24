import type { MetadataRoute } from 'next'

// Lets the team install Terebra ERP on a desktop or phone home screen with the Terebra icon.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Terebra ERP',
    short_name: 'Terebra',
    description: 'Purchasing, stock, invoicing and M-Pesa collections for Terebra Agri Services.',
    start_url: '/dashboard',
    display: 'standalone',
    background_color: '#FFFFFF',
    theme_color: '#0B0B0B',
    icons: [
      { src: '/brand/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/brand/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/brand/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
