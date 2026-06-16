import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Движок и данные лежат в корне репозитория (../src, ../data) — разрешаем Vite
// читать на уровень выше, чтобы фронт импортировал их напрямую без копий.
export default defineConfig({
  plugins: [react()],
  server: {
    fs: { allow: ['..'] },
  },
});
