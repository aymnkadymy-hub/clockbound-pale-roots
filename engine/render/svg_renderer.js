// Retained-mode SVG renderer. A scene is a stack of layers; a layer holds static markup
// (built once) and dynamic nodes (functions returning markup each frame). The camera is a
// transform on the world group; parallax layers get their own offset. Works on the real
// DOM and on MiniDocument alike, so frames can be rasterised headlessly.
const NS = 'http://www.w3.org/2000/svg';

export class SvgRenderer {
  /**
   * @param {Document|import('./minidom.js').MiniDocument} doc
   * @param {{viewport?:number[], clearColor?:string}} opts
   */
  constructor(doc, opts = {}) {
    this.doc = doc;
    this.viewport = opts.viewport ?? [1152, 648];
    this.root = this.el('svg', { xmlns: NS, viewBox: `0 0 ${this.viewport[0]} ${this.viewport[1]}`, preserveAspectRatio: 'xMidYMid meet', width: '100%', height: '100%' });
    this.defs = this.root.appendChild(this.el('defs'));
    this.clear = this.root.appendChild(this.el('rect', { x: 0, y: 0, width: this.viewport[0], height: this.viewport[1], fill: opts.clearColor ?? '#000' }));
    this.world = this.root.appendChild(this.el('g', { id: 'world' }));
    this.screen = this.root.appendChild(this.el('g', { id: 'screen' }));
    /** @type {Map<string, {g: any, parallax: number, dynamic: {node:any, fn:Function}[]}>} */
    this.layers = new Map();
    this.cameraX = 0; this.cameraY = 0;
  }

  el(tag, attrs = {}) {
    const e = this.doc.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    return e;
  }

  addDefs(markup) { const g = this.el('g'); g.innerHTML = markup; this.defs.appendChild(g); return g; }

  /**
   * @param {string} name
   * @param {{parallax?:number, screen?:boolean, style?:Object, html?:string}} o parallax 1 = world speed, 0 = fixed
   */
  layer(name, o = {}) {
    const g = this.el('g', { id: name });
    if (o.style) Object.assign(g.style, o.style);
    if (o.html) g.innerHTML = o.html;
    (o.screen ? this.screen : this.world).appendChild(g);
    const L = { g, parallax: o.parallax ?? 1, screen: !!o.screen, dynamic: [] };
    this.layers.set(name, L);
    return L;
  }

  /** Add a dynamic node to a layer: `fn(state)` returns {html?, transform?, display?} each frame. */
  dynamic(layerName, id, fn) {
    const L = this.layers.get(layerName);
    const node = L.g.appendChild(this.el('g', { id }));
    const d = { node, fn, lastHtml: null, lastDisplay: null, lastTransform: null, lastOpacity: null };
    L.dynamic.push(d);
    return node;
  }

  setCamera(cx, cy) { this.cameraX = cx; this.cameraY = cy; }

  /** Update camera transform, parallax offsets and dynamic nodes. */
  render(state) {
    const hx = this.viewport[0] * 0.5, hy = this.viewport[1] * 0.5;
    const ox = hx - this.cameraX, oy = hy - this.cameraY;
    // an attribute is written only when its value changes: rewriting the same value still costs the browser work
    const wt = `translate(${ox.toFixed(2)},${oy.toFixed(2)})`;
    if (wt !== this._worldTransform) { this.world.setAttribute('transform', wt); this._worldTransform = wt; }
    for (const L of this.layers.values()) {
      if (!L.screen && L.parallax !== 1) {
        // Godot depth_layer: position = (center - (576,476)) * (1 - scroll)
        const px = (this.cameraX - 576) * (1 - L.parallax), py = (this.cameraY - 476) * (1 - L.parallax);
        const lt = `translate(${px.toFixed(2)},${py.toFixed(2)})`;
        if (lt !== L.lastTransform) { L.g.setAttribute('transform', lt); L.lastTransform = lt; }
      }
      for (const d of L.dynamic) {
        const r = d.fn(state);
        if (!r) continue;
        if (r.html !== undefined && r.html !== d.lastHtml) { d.node.innerHTML = r.html; d.lastHtml = r.html; }
        if (r.transform !== undefined && r.transform !== d.lastTransform) { d.node.setAttribute('transform', r.transform); d.lastTransform = r.transform; }
        if (r.display !== undefined && r.display !== d.lastDisplay) { d.node.setAttribute('display', r.display ? 'inline' : 'none'); d.lastDisplay = r.display; }
        if (r.opacity !== undefined && r.opacity !== d.lastOpacity) { d.node.setAttribute('opacity', r.opacity); d.lastOpacity = r.opacity; }
      }
    }
  }

  toString() { return this.root.toString(); }
}
