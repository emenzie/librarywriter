import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  // Hosted on GitHub Pages at https://emenzie.github.io/librarywriter/
  base: '/librarywriter/',
  plugins: [react()],
})
