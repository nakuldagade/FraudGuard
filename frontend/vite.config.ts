/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // With VITE_API_BASE_URL set to an empty string the page calls /api on its own origin, and the dev server passes it on.
  // That way the UI can run on any port without changing the backend's CORS list.
  // The Host header stays as it is (changeOrigin: false), or the backend would take the call for a cross-origin one and answer 403.
  server: {
    proxy: { '/api': { target: process.env.VITE_PROXY_TARGET ?? 'http://localhost:8080', changeOrigin: false } },
    // policy.test.ts compares the browser copy of the policy with the backend's settings, which are outside this folder
    fs: process.env.VITEST ? { allow: ['..'] } : {},
  },
  build: { chunkSizeWarningLimit: 600 }, // three.js is 550 kB on its own; it is a separate file that loads after the page
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
    include: ['src/**/*.test.{ts,tsx}'],   // e2e/ is Playwright's, run with npm run test:e2e
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/test/**', 'src/**/*.test.{ts,tsx}', 'src/main.tsx'],
      reporter: ['text-summary', 'text'],
    },
  },
})
