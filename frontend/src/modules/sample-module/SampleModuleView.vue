<template>
  <main class="floor">
    <model-viewer
      :src="floorUrl"
      class="floor-viewer"
      camera-controls
      camera-orbit="32deg 60deg 43m"
      camera-target="0m 1.4m 0m"
      field-of-view="39deg"
      shadow-intensity="0.85"
      exposure="1.05"
      touch-action="none"
      interaction-prompt="none"
      alt="Car wash bay, reception room, and brake fluid display rack on one 3D floor"
      @load="status = 'ready'"
      @error="status = 'error'"
    ></model-viewer>
    <p v-if="status !== 'ready'" class="scene-status" role="status">
      {{ status === 'error' ? 'The 3D scene could not load. Reload to try again.' : 'Loading the 3D floor…' }}
    </p>
  </main>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import floorUrl from '@/assets/Car Wash Test Floor.glb?url'

const status = ref<'loading' | 'ready' | 'error'>('loading')

onMounted(() => {
  if (customElements.get('model-viewer')) return

  const existing = document.querySelector<HTMLScriptElement>('script[data-floor-viewer]')
  const script = existing ?? document.createElement('script')
  script.addEventListener('error', () => {
    status.value = 'error'
    script.remove()
  }, { once: true })
  if (!existing) {
    script.type = 'module'
    script.src = 'https://ajax.googleapis.com/ajax/libs/model-viewer/4.0.0/model-viewer.min.js'
    script.dataset.floorViewer = ''
    document.head.appendChild(script)
  }
})
</script>

<style scoped>
.floor {
  position: relative;
  width: 100%;
  height: 100dvh;
  background: radial-gradient(ellipse at center, #4b6270, #263848);
}

.floor-viewer {
  display: block;
  width: 100%;
  height: 100%;
  --poster-color: transparent;
}

.scene-status {
  position: absolute;
  inset: 50% auto auto 50%;
  transform: translate(-50%, -50%);
  margin: 0;
  padding: 10px 14px;
  border-radius: 8px;
  background: #122235;
  color: white;
  font: 14px system-ui, sans-serif;
  text-align: center;
  pointer-events: none;
}
</style>
