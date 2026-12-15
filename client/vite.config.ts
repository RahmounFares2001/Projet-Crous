import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // En développement, toutes les requêtes vers /api sont redirigées
    // vers le serveur NestJS (port 3000). Ça évite les problèmes de CORS.
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
})
