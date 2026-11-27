import { defineConfig, loadEnv, type ViteDevServer } from 'vite'
import experiment from './api/experiment.js'
import results from './api/results.js'

function mountApi(server: Pick<ViteDevServer, 'middlewares'>) {
  server.middlewares.use('/api/experiment', experiment)
  server.middlewares.use('/api/results', results)
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  for (const key of ['DATABASE_URL', 'VITE_FLAGSMITH_ENVIRONMENT_ID', 'FLAGSMITH_MANAGEMENT_API_KEY',
    'FLAGSMITH_EXPERIMENT_ID', 'FLAGSMITH_PRIMARY_METRIC_ID', 'EXPERIMENT_SCOPE']) {
    if (process.env[key] === undefined && env[key]) process.env[key] = env[key]
  }
  return {
    plugins: [{ name: 'road-rage-local-api', configureServer: mountApi, configurePreviewServer: mountApi }],
    build: { rollupOptions: { input: { game: 'index.html', results: 'results.html' } } },
    cacheDir: 'node_modules/.cache/last-exit-vite',
    optimizeDeps: {
      include: ['three', 'three/examples/jsm/loaders/GLTFLoader.js', '@dimforge/rapier3d-compat']
    }
  }
})
