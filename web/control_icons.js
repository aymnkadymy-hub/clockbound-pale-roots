// Original line-art touch glyphs, consistent 24×24 viewBox. No external icon set.
export const ICON_PATHS=Object.freeze({
  joystick:'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20ZM12 7v-3m-2 2 2-2 2 2M7 12H4m2-2-2 2 2 2M17 12h3m-2-2 2 2-2 2',
  left:'M15 5 7 12l8 7M7 12h13',
  right:'M9 5l8 7-8 7m8-7H4',
  walk:'M9 22l2-6-2-4 2-4 4 4h4M11 8l-4 5-3 2M14 13l3 7M13 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4',
  guard:'M12 3 4 6v6c0 5 4 8 8 10 4-2 8-5 8-10V6l-8-3Z M12 7v10',
  slide:'M3 20h18M3 14h5l5-5 4 3 4 5M12 10l-2 6-5 2M17 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4',
  blade:'M4 20l4-4M6 14l4 4M9 15 19 5l2-2-1 5-9 9M3 21l1 1',
  jump:'M12 20V4M6 10l6-6 6 6M5 22h14',
  dash:'M3 6l6 6-6 6M11 6l6 6-6 6M18 6l4 6-4 6',
  chant:'M9 18V6l9-3v12M9 18c-4-2-7 0-6 3 2 2 6 1 6-3M18 15c-4-2-7 0-6 3 2 2 6 1 6-3',
  interact:'M12 3 16 8l5 4-5 4-4 5-4-5-5-4 5-4 4-5ZM12 9v6M9 12h6',
  rewind:'M4 10a8 8 0 1 1 1 7M4 10V4M4 10h6M12 7v6l4 2',
  map:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2V5Zm6-2v16m6-14v16',
  pause:'M8 5v14m8-14v14',
  continue:'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18Zm0 4v5l5 3',
});
export function controlIcon(doc,key,fallback='') {
  if(!doc.createElementNS){const span=doc.createElement('span');span.textContent=fallback;span.setAttribute('aria-hidden','true');return span;}
  const ns='http://www.w3.org/2000/svg',svg=doc.createElementNS(ns,'svg'),path=doc.createElementNS(ns,'path');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
  const iconKey=key==='attack'?'blade':key; // engine action and visible legend share the same original sword glyph
  path.setAttribute('d',ICON_PATHS[iconKey]??ICON_PATHS.continue);path.setAttribute('fill','none');path.setAttribute('stroke','currentColor');path.setAttribute('stroke-width','1.7');path.setAttribute('stroke-linecap','round');path.setAttribute('stroke-linejoin','round');
  svg.appendChild(path);return svg;
}
export const LEGEND=[
  ['joystick','Tilt gently to walk · farther to run · push up to jump'],['guard','Guard'],['slide','Slide'],['blade','Blade'],['jump','Jump'],['interact','Interact'],['map','Hold Map'],['pause','Pause'],['dash','Dash (unlock)'],['chant','Chant (unlock)'],['rewind','Rewind (unlock)']
];
