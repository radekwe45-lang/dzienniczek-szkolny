import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// base './' pozwala hostować w podkatalogu (np. GitHub Pages)
export default defineConfig({ plugins: [react()], base: './' });
