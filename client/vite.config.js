import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],
  server: {
    // Uploaded images are stored as same-origin /media/... paths; in development
    // the Express server on :5000 serves them.
    proxy: {
      '/media': 'http://localhost:5000',
    },
  },
})
