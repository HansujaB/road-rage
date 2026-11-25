import { defineConfig } from 'vite'

export default defineConfig({
  cacheDir: 'node_modules/.cache/last-exit-vite',
  optimizeDeps: {
    include: ['three', 'three/examples/jsm/loaders/GLTFLoader.js', '@dimforge/rapier3d-compat']
  }
})
