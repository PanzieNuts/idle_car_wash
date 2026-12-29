import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueJsx from '@vitejs/plugin-vue-jsx'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [
    vue({
      template: {
        compilerOptions: {
          isCustomElement: (tag: string) => tag === 'model-viewer',
        },
      },
    }),
    vueJsx(),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  preview: {
    proxy: {
      '^/api/(login|register|logout|user|auth/google|rewards|player/coins|admin)(/|$|[?])': 'http://127.0.0.1:8000',
    },
  },
  build: {
    chunkSizeWarningLimit: 800,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (
              id.includes('/@google/model-viewer/') ||
              id.includes('/three/') ||
              id.includes('/lit')
            ) {
              return 'model-viewer'
            }
            if (id.includes('/vue/dist/')) return 'vue-core'
            if (id.includes('vue-router')) return 'vue-router'
            if (id.includes('pinia')) return 'pinia'

            if (id.includes('primevue')) return 'primevue'
            if (id.includes('chart.js')) return 'charts'
          }
        },
      },
    },
  },
})
