import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm', 'cjs'],
  dts: true,
  clean: true,
  sourcemap: true,
  external: ['react', 'react-dom', 'nepali-date-converter'],
  // Works inside Next.js app-router client trees.
  banner: { js: "'use client';" },
});
