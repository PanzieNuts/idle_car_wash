import { mount } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import GameSettings from './GameSettings.vue'

it('updates scene controls and handles native dialog dismissal', async () => {
  const showModal = vi.fn()
  class TestDialog extends HTMLDialogElement {
    showModal = showModal
    close() {
      this.dispatchEvent(new Event('close'))
    }
  }
  const proto = HTMLDialogElement.prototype
  const previous = Object.getOwnPropertyDescriptors(proto)
  Object.defineProperty(proto, 'showModal', { value: showModal, configurable: true })
  Object.defineProperty(proto, 'close', { value: TestDialog.prototype.close, configurable: true })
  try {
    const wrapper = mount(GameSettings, {
      props: { colorMode: 'vibrant', panSpeed: 100, zoomSpeed: 100, shadows: true },
    })
    expect(showModal).toHaveBeenCalledOnce()
    await wrapper.get('select').setValue('soft')
    await wrapper.get('[aria-label="Pan speed"]').setValue('125')
    await wrapper.get('[aria-label="Zoom speed"]').setValue('75')
    await wrapper.get('[aria-label="Shadows"]').trigger('click')
    expect(wrapper.emitted('update:colorMode')).toEqual([['soft']])
    expect(wrapper.emitted('update:panSpeed')).toEqual([[125]])
    expect(wrapper.emitted('update:zoomSpeed')).toEqual([[75]])
    expect(wrapper.emitted('update:shadows')).toEqual([[false]])
    await wrapper.get('.back').trigger('click')
    expect(wrapper.emitted('close')).toHaveLength(1)
    wrapper.unmount()
  } finally {
    for (const key of ['showModal', 'close'] as const) {
      const descriptor = previous[key]
      if (descriptor) Object.defineProperty(proto, key, descriptor)
      else Reflect.deleteProperty(proto, key)
    }
  }
})
