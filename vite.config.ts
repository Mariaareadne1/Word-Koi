import { defineConfig } from 'vite';
// Relative by default so the build runs from any folder. `npm run build:site`
// pins it to /word-koi/ for mariashowalter.com.
export default defineConfig({ base: './', build: { target: 'es2022', rollupOptions: { input: ['index.html', 'site.html', 'under.html', 'shore.html', 'paper.html'] } } });
