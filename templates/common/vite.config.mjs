import { defineConfig } from 'vite';
import { browserBoundary } from './scripts/browser-boundary.mjs';

export default defineConfig({ plugins: [browserBoundary()] });
