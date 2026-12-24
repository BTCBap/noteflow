/** Small line icons. Stroke uses currentColor so theme switches recolor them. */

const wrap = (body) => `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

const eighth = `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="currentColor"><g transform="translate(11.15 2.35) scale(0.086)"><path d="M-3 2C40 0 92 8 112 36C132 64 124 96 96 112C78 122 62 112 66 96C78 92 96 72 88 48C80 26 48 28 -3 40Z"/><rect x="-14" y="0" width="14" height="160" rx="2"/><ellipse cx="-58" cy="168" rx="56" ry="36" transform="rotate(-20 -58 168)"/></g></svg>`;

export const icons = {
  home: wrap(`<path d="M4 11.5 12 4l8 7.5"/><path d="M7 10.5V20h10v-9.5"/>`),
  practice: eighth,
  progress: wrap(`<path d="M4 19h16"/><path d="M7 16l3.2-4.2 2.6 2.4L17 8"/><path d="M14.5 8H17v2.6"/>`),
  settings: wrap(`<circle cx="12" cy="12" r="3"/><path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6 6l1.6 1.6M16.4 16.4 18 18M18 6l-1.6 1.6M7.6 16.4 6 18"/>`),
  pause: wrap(`<path d="M8 5.5v13M16 5.5v13"/>`),
  play: wrap(`<path d="M8 5.5v13l11-6.5-11-6.5z" fill="currentColor" stroke="none"/>`),
  speaker: wrap(`<path d="M4 10h3.2L11 6.5v11L7.2 14H4v-4z"/><path d="M14.5 9.2a3.6 3.6 0 0 1 0 5.6M16.8 7a6.2 6.2 0 0 1 0 10"/>`),
};
