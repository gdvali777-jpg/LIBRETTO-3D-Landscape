// Libretto 360°: the Kuula collection from Marketing & Sales / 06_Interior Renders 360
// (two-bedroom interior). There are no drone panorama tiles for Libretto, so the tour
// dialog shows this collection in a frame. Nothing is copied into this repository.
export const KUULA_URL = 'https://kuula.co/share/collection/7T53k?logo=1&info=1&fs=1&vr=0&sd=1&thumbs=1';
export const TOUR_VIEWS = [1];
export const tourThumb = () => 'renders/ext-05-thumb.webp';

let frame = null;

export function mount(container) {
  if (frame && frame.isConnected) return Promise.resolve();
  frame = document.createElement('iframe');
  frame.className = 'kuula-frame tour-kuula';
  frame.title = '360°';
  frame.src = KUULA_URL;
  frame.loading = 'eager';
  frame.referrerPolicy = 'no-referrer';
  frame.allow = 'fullscreen; xr-spatial-tracking; gyroscope; accelerometer';
  frame.setAttribute('allowfullscreen', '');
  frame.style.cssText = 'width:100%;height:100%;border:0;display:block';
  container.replaceChildren(frame);
  return Promise.resolve();
}

export function load() {}

export function destroy() {
  frame?.remove();
  frame = null;
}
