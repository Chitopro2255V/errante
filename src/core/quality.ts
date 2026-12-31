import type { Quality } from '../scene/context';

/** Nivel inicial según el dispositivo; el bucle principal lo ajusta después midiendo el tiempo de cuadro. */
export function pickQuality(gl: WebGL2RenderingContext): Quality {
  const param = new URLSearchParams(location.search).get('calidad');
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const gpu = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
  const max = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
  const touch = matchMedia('(pointer: coarse)').matches;
  const small = Math.min(screen.width, screen.height) < 820;
  const weak = /swiftshader|llvmpipe|software|mali-[gt][1-6]|adreno \(tm\) [3-5]|intel.*hd graphics/i.test(gpu);
  let tier: Quality['tier'] = weak ? 'baja' : touch && small ? 'media' : 'alta';
  if (param === 'alta' || param === 'media' || param === 'baja') tier = param;
  const D = window.devicePixelRatio || 1;
  const base: Record<Quality['tier'], Quality> = {
    alta: { tier: 'alta', dpr: Math.min(D, 2), samples: 4, volScale: 0.6, steps: 64, maxTex: max >= 8192 ? 8 : 4, stars: 1e9, points: 1, texBudget: 720e6 },
    media: { tier: 'media', dpr: Math.min(D, 1.75), samples: 4, volScale: 0.5, steps: 44, maxTex: 4, stars: 60000, points: 0.55, texBudget: 300e6 },
    baja: { tier: 'baja', dpr: Math.min(D, 1), samples: 0, volScale: 0.42, steps: 30, maxTex: 2, stars: 40000, points: 0.35, texBudget: 160e6 },
  };
  return base[tier];
}
