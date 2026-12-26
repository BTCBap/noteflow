/** Small line icons. Stroke uses currentColor so theme switches recolor them. */

const wrap = (body) => `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

const eighth = `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="currentColor"><g transform="translate(11.15 2.35) scale(0.086)"><path d="M-3 2C40 0 92 8 112 36C132 64 124 96 96 112C78 122 62 112 66 96C78 92 96 72 88 48C80 26 48 28 -3 40Z"/><rect x="-14" y="0" width="14" height="160" rx="2"/><ellipse cx="-58" cy="168" rx="56" ry="36" transform="rotate(-20 -58 168)"/></g></svg>`;

export const icons = {
  home: wrap(`<path d="M4 11.5 12 4l8 7.5"/><path d="M7 10.5V20h10v-9.5"/>`),
  practice: eighth,
  progress: wrap(`<path d="M4 19h16"/><path d="M7 16l3.2-4.2 2.6 2.4L17 8"/><path d="M14.5 8H17v2.6"/>`),
  settings: `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M19.14 12.94c.04-.31.06-.63.06-.94 0-.31-.02-.63-.06-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.49.49 0 0 0-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54a.48.48 0 0 0-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.04.31-.06.63-.06.94s.02.63.06.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.03-1.58zM12 15.6A3.6 3.6 0 1 1 12 8.4a3.6 3.6 0 0 1 0 7.2z"/></svg>`,
  pause: wrap(`<path d="M8 5.5v13M16 5.5v13"/>`),
  play: wrap(`<path d="M8 5.5v13l11-6.5-11-6.5z" fill="currentColor" stroke="none"/>`),
  speaker: wrap(`<path d="M4 10h3.2L11 6.5v11L7.2 14H4v-4z"/><path d="M14.5 9.2a3.6 3.6 0 0 1 0 5.6M16.8 7a6.2 6.2 0 0 1 0 10"/>`),
};
