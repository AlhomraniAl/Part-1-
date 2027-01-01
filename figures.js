// Draws the diagrams in the further readings. Each figure is {k: kind, t: title, r: rows, q?: question}.
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const SCALE_COLORS = ['#8ec1fb', '#a9a8f6', '#c48fe9', '#d873c5', '#e26e9d', '#ea8378'];
const FIG = {
  flow: f => `<ol class="flow">${f.r.map(([a, b]) => `<li><b>${esc(a)}</b>${esc(b)}</li>`).join('')}</ol>`,
  line: f => `<ol class="flow time">${f.r.map(([a, b]) => `<li><b>${esc(a)}</b>${esc(b)}</li>`).join('')}</ol>`,
  tree: f => `<div class="tree"><div class="q">${esc(f.q)}</div><ul>${f.r.map(([c, a]) => `<li><div class="c">${esc(c)}</div><div class="a">${esc(a)}</div></li>`).join('')}</ul></div>`,
  hub: f => `<div class="hub"><div class="core">${f.r.length}</div><ul>${f.r.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`,
  scale: f => `<ul class="scale">${f.r.map(([a, b], i) => `<li><i style="--c:${SCALE_COLORS[Math.round(i * (SCALE_COLORS.length - 1) / Math.max(1, f.r.length - 1))]}"></i><b>${esc(a)}</b><span>${esc(b)}</span></li>`).join('')}</ul>`,
  table: f => { const [h, ...rows] = f.r; return `<div class="scroll"><table class="${h.length > 4 ? 'w' : ''}"><thead><tr>${h.map(x => `<th scope="col">${esc(x)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(x => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`; }
};
const drawFigure = f => `<figure class="fig ${f.k === 'table' && f.r[0].length > 3 ? 'wide' : ''}"><figcaption>${esc(f.t)}</figcaption>${FIG[f.k](f)}</figure>`;
