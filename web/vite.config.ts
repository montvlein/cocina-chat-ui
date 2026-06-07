import { defineConfig } from 'vite'
import solidPlugin from 'vite-plugin-solid';
import path from 'path'

export default defineConfig({
  plugins: [solidPlugin()],
  server: {
    port: 3000,
    proxy: {
      '/api': 'http://localhost:8090',
      '/ws': {
        target: 'http://localhost:8090',
        ws: true,
      },
    },
  },
  resolve: {
    alias: {
      '@cocina/core': path.resolve(__dirname, '../packages/core/src'),
      '@cocina/ui': path.resolve(__dirname, '../packages/ui/src'),
    },
  },
  build: {
    target: 'esnext',
    minify: 'esbuild',
  },
})
