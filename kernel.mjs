// ContrastGate — WCAG 2.1 relative luminance + contrast ratio, pass/fail classification.
// Pure, total: every exported function returns a value, never throws.

const THRESHOLDS = Object.freeze({
  AA_NORMAL: 4.5,
  AA_LARGE: 3.0,
  AAA_NORMAL: 7.0,
  AAA_LARGE: 4.5
});

function channelToLinear(c) {
  const cs = c / 255;
  return cs <= 0.03928 ? cs / 12.92 : Math.pow((cs + 0.055) / 1.055, 2.4);
}

function isValidChannel(v) {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 255;
}

export function relativeLuminance(rgb) {
  if (rgb === null || typeof rgb !== 'object') {
    return { ok: false, why: 'rgb must be an object of the form {r,g,b}' };
  }
  const { r, g, b } = rgb;
  for (const [name, val] of [['r', r], ['g', g], ['b', b]]) {
    if (!isValidChannel(val)) {
      return { ok: false, why: `invalid channel "${name}": must be a finite number in [0,255], got ${val}` };
    }
  }
  const R = channelToLinear(r);
  const G = channelToLinear(g);
  const B = channelToLinear(b);
  const L = 0.2126 * R + 0.7152 * G + 0.0722 * B;
  return { ok: true, value: L };
}

export function contrastRatio(rgbA, rgbB) {
  const lA = relativeLuminance(rgbA);
  if (!lA.ok) return { ok: false, why: `first color invalid: ${lA.why}` };
  const lB = relativeLuminance(rgbB);
  if (!lB.ok) return { ok: false, why: `second color invalid: ${lB.why}` };
  const lighter = Math.max(lA.value, lB.value);
  const darker = Math.min(lA.value, lB.value);
  const ratio = (lighter + 0.05) / (darker + 0.05);
  return { ok: true, value: ratio };
}

// WCAG "large text" = >=18pt regular or >=14pt bold, expressed here in px (1pt = 4/3 px).
export function isLargeText(fontSizePx, bold) {
  if (typeof fontSizePx !== 'number' || !Number.isFinite(fontSizePx) || fontSizePx <= 0) {
    return { ok: false, why: 'fontSizePx must be a positive finite number' };
  }
  const large = bold === true ? fontSizePx >= 18.667 : fontSizePx >= 24;
  return { ok: true, value: large };
}

export function classify(ratio, opts = {}) {
  if (typeof ratio !== 'number' || !Number.isFinite(ratio) || ratio < 1) {
    return { ok: false, why: 'ratio must be a finite number >= 1' };
  }
  const large = opts && opts.large === true;
  const aaThreshold = large ? THRESHOLDS.AA_LARGE : THRESHOLDS.AA_NORMAL;
  const aaaThreshold = large ? THRESHOLDS.AAA_LARGE : THRESHOLDS.AAA_NORMAL;
  return {
    ok: true,
    value: {
      ratio,
      large,
      AA: ratio >= aaThreshold,
      AAA: ratio >= aaaThreshold,
      aaThreshold,
      aaaThreshold
    }
  };
}

export { THRESHOLDS };
