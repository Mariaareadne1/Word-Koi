import { defineConfig } from 'vite';
// Relative by default so the build runs from any folder. `npm run build:site`
// pins it to /word-koi/ for mariashowalter.com.
// `--mode site` builds only the three pages that are public there.
const all = ['index.html', 'site.html', 'under.html', 'shore.html', 'paper.html'];
const open = ['index.html', 'under.html', 'paper.html'];
export default defineConfig(({ mode }) => ({ base: './', build: { target: 'es2022', rollupOptions: { input: mode === 'site' ? open : all } } }));
