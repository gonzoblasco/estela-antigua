import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
// SINGLE=1 genera un HTML suelto para probar con doble clic; el build normal queda dividido.
export default defineConfig({ base: './', plugins: [react(), ...(process.env.SINGLE ? [viteSingleFile()] : [])] });
