/** Dictionary is rendered by WordPress in the current locale; Italian is the fallback. */
export function iptT(message, values = {}) {
  const translated = globalThis.iptI18n?.['scrivania-collaborativa-api']?.[message] ?? message;
  return translated.replace(/\{(\w+)\}/g, (match, key) => Object.prototype.hasOwnProperty.call(values, key) ? String(values[key]) : match);
}
