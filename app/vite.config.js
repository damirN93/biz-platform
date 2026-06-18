import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Движок и данные лежат в корне репозитория (../src, ../data) — разрешаем Vite
// читать на уровень выше, чтобы фронт импортировал их напрямую без копий.
// base: для GitHub Pages сайт живёт по пути /biz-platform/, локально — по /.
export default defineConfig(({ command }) => ({
  plugins: [react()],
  base: command === 'build' ? '/biz-platform/' : '/',
  server: {
    fs: { allow: ['..'] },
  },
}));
