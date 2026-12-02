import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
export default defineConfig({base:process.env.GITHUB_PAGES_BASE||'/',plugins:[react(),tailwindcss()],server:{proxy:{'/api':'http://localhost:3001'}}});
