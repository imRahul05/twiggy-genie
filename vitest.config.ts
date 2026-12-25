import { defineConfig } from 'vitest/config';
import path from 'node:path';
export default defineConfig({ test: { env: { GENIE_CACHE: '0' }, testTimeout: 30000, hookTimeout: 60000, fileParallelism: false }, resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } } });
