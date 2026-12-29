<template>
  <dialog ref="modal" aria-labelledby="settings-title" @close="emit('close')">
    <div class="stripe"></div>
    <div class="sheet">
      <header>
        <h2 id="settings-title">Settings</h2>
        <button class="close" aria-label="Close settings" @click="modal?.close()">
          <i class="pi pi-times"></i>
        </button>
      </header>
      <label
        >Color intensity<select v-model="colorMode">
          <option value="vibrant">Vibrant</option>
          <option value="soft">Soft</option>
        </select></label
      >
      <label
        >Pan speed<span class="slider"
          ><input
            v-model.number="panSpeed"
            type="range"
            min="25"
            max="200"
            step="5"
            aria-label="Pan speed"
          /><span>{{ panSpeed }}%</span></span
        ></label
      >
      <label
        >Zoom speed<span class="slider"
          ><input
            v-model.number="zoomSpeed"
            type="range"
            min="25"
            max="200"
            step="5"
            aria-label="Zoom speed"
          /><span>{{ zoomSpeed }}%</span></span
        ></label
      >
      <div class="row">
        Shadows<button aria-label="Shadows" :aria-pressed="shadows" @click="shadows = !shadows">
          {{ shadows ? 'On' : 'Off' }}
        </button>
      </div>
      <div v-if="fullscreenSupported" class="row">
        Fullscreen<button
          aria-label="Fullscreen"
          :aria-pressed="fullscreen"
          @click="toggleFullscreen"
        >
          {{ fullscreen ? 'On' : 'Off' }}
        </button>
      </div>
      <p v-if="error" role="alert">{{ error }}</p>
      <div class="row">Camera<button @click="resetCamera">Reset camera</button></div>
      <div class="row">Account<button @click="emit('sign-out')">Sign out</button></div>
      <button class="back" @click="modal?.close()">
        <i class="pi pi-arrow-left" aria-hidden="true"></i> Back
      </button>
    </div>
  </dialog>
</template>
<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
const colorMode = defineModel<'vibrant' | 'soft'>('colorMode', { required: true })
const panSpeed = defineModel<number>('panSpeed', { required: true })
const zoomSpeed = defineModel<number>('zoomSpeed', { required: true })
const shadows = defineModel<boolean>('shadows', { required: true })
const emit = defineEmits<{ close: []; 'reset-camera': []; 'sign-out': [] }>()
const modal = ref<HTMLDialogElement>()
const fullscreenSupported = document.fullscreenEnabled
const fullscreen = ref(!!document.fullscreenElement)
const error = ref('')
function syncFullscreen() {
  fullscreen.value = !!document.fullscreenElement
}
async function toggleFullscreen() {
  error.value = ''
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    error.value = 'Your browser could not switch fullscreen mode.'
  }
}
onMounted(() => {
  modal.value?.showModal()
  document.addEventListener('fullscreenchange', syncFullscreen)
})
onUnmounted(() => document.removeEventListener('fullscreenchange', syncFullscreen))
function resetCamera() {
  emit('reset-camera')
  modal.value?.close()
}
</script>
<style scoped>
dialog {
  margin: auto;
  padding: 0;
  width: min(550px, 94vw);
  max-height: 92dvh;
  overflow: auto;
  overscroll-behavior: contain;
  border: 3px solid #113e80;
  border-radius: 26px;
  background: linear-gradient(#f7fcff, #d5efff);
  color: #123564;
  font: inherit;
  font-size: clamp(15px, 3.6vw, 19px);
  font-weight: 850;
  box-shadow:
    0 7px #102f63,
    0 20px 65px #061f5080;
  scrollbar-color: #368cd6 #d7efff;
}
dialog::backdrop {
  background: #071c40a1;
  backdrop-filter: blur(4px);
}
.stripe {
  height: 29px;
  background: repeating-linear-gradient(90deg, #2176d9 0 48px, #9de8ff 48px 96px);
  border-bottom: 4px solid #1955ac;
}
.sheet {
  padding: 0 clamp(15px, 6vw, 36px) 22px;
}
header,
label,
.row {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  min-height: 60px;
  border-bottom: 1px solid #add1ee;
}
header {
  min-height: 86px;
  border-bottom: 2px dashed #8abbe1;
}
h2 {
  font-size: clamp(30px, 7vw, 39px);
  font-weight: 950;
  margin: 0;
  color: #144d9c;
  text-shadow: 0 2px white;
}
button,
select {
  font: inherit;
  font-size: 0.92em;
  color: inherit;
  cursor: pointer;
  border: 1px solid #94c9f3;
  border-radius: 14px;
  background: #c0e5ff;
  min-height: 40px;
  width: clamp(118px, 34%, 160px);
  box-shadow:
    inset 0 2px #ffffff66,
    0 2px #80b6de;
}
select {
  width: 46%;
  padding: 0 12px;
}
button[aria-pressed='true'] {
  background: linear-gradient(#2089ea, #1454bc);
  color: white;
  border-color: #1454bc;
  box-shadow: 0 3px #103c88;
}
.close {
  width: 46px;
  height: 46px;
  border-radius: 50%;
  color: white;
  background: linear-gradient(#ff7586, #df1748);
  border: 2px solid #9e1835;
  box-shadow:
    inset 0 3px #ffb6ba,
    0 4px #81143e;
  font-size: 21px;
  display: grid;
  place-items: center;
}
.slider {
  display: grid;
  grid-template-columns: 1fr 4ch;
  gap: 10px;
  width: 51%;
  text-align: right;
  font-variant-numeric: tabular-nums;
  align-items: center;
}
input {
  width: 100%;
  min-width: 0;
  accent-color: #1463c5;
  cursor: pointer;
}
.back {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  margin: 25px auto 0;
  min-height: 48px;
  width: 164px;
  border: 2px solid #aa6410;
  border-radius: 20px;
  box-shadow:
    inset 0 3px #fff7bd,
    0 4px #995213;
  background: linear-gradient(#fff280, #ffbd33);
  color: #452900;
  font-size: 1.05em;
}
button:hover {
  filter: brightness(1.06);
}
button:active {
  transform: translateY(2px);
}
</style>
