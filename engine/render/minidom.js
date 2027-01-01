// A tiny DOM-like tree for headless rendering: the same calls the browser renderer makes
// (createElementNS, setAttribute, appendChild, innerHTML, textContent) build a tree that
// serialises to SVG text. Node tests rasterise that text with rsvg-convert.

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ESC[ch]);

export class MiniElement {
  constructor(tag) { this.tagName = tag; this.attrs = new Map(); this.children = []; this._html = ''; this._text = ''; this.style = {}; this.parentNode = null; }
  setAttribute(k, v) { this.attrs.set(k, String(v)); }
  getAttribute(k) { return this.attrs.get(k) ?? null; }
  removeAttribute(k) { this.attrs.delete(k); }
  appendChild(c) { c.parentNode = this; this.children.push(c); return c; }
  removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); c.parentNode = null; return c; }
  remove() { this.parentNode?.removeChild(this); }
  set innerHTML(s) { this.children.length = 0; this._html = s; this._text = ''; }
  get innerHTML() { return this._html + this.children.map((c) => c.toString()).join(''); }
  set textContent(s) { this.children.length = 0; this._html = ''; this._text = s; }
  get textContent() { return this._text; }
  toString() {
    const style = Object.entries(this.style).map(([k, v]) => `${k.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())}:${v}`).join(';');
    let a = '';
    for (const [k, v] of this.attrs) a += ` ${k}="${esc(v)}"`;
    if (style) a += ` style="${esc(style)}"`;
    const inner = this._text ? esc(this._text) : this._html + this.children.map((c) => c.toString()).join('');
    return `<${this.tagName}${a}>${inner}</${this.tagName}>`;
  }
}

export class MiniDocument {
  createElementNS(_ns, tag) { return new MiniElement(tag); }
  createElement(tag) { return new MiniElement(tag); }
}
