import { ModelViewerElement } from '@google/model-viewer'

ModelViewerElement.dracoDecoderLocation = new URL(
  import.meta.env.BASE_URL + 'draco/',
  window.location.origin,
).href

export { ModelViewerElement }
