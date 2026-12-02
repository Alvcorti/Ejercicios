// Shared drawing code for the tactical boards (Methodology and Learning Path).
{
const esc = s => String(s ?? "").replace(/[&<>"']/g, m => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m]));
const SC = window.SCENES || {}, SCENE_FOR = window.SCENE_FOR || {};
const FW = 80, FH = 100;
const fx = x => (2 + x * (FW - 4)).toFixed(2), fy = y => (2 + y * (FH - 4)).toFixed(2);
function field() {
  const s = 'stroke="rgba(255,255,255,.7)" stroke-width=".45" fill="none"';
  let st = "";
  for (let i = 0; i < 10; i++) st += `<rect x="0" y="${i * 10}" width="${FW}" height="10" fill="${i % 2 ? "#226a3c" : "#1f6137"}"/>`;
  return st + `<rect x="2" y="2" width="${FW - 4}" height="${FH - 4}" ${s}/><line x1="2" y1="${FH / 2}" x2="${FW - 2}" y2="${FH / 2}" ${s}/><circle cx="${FW / 2}" cy="${FH / 2}" r="9" ${s}/>
    <rect x="${FW / 2 - 18}" y="2" width="36" height="14" ${s}/><rect x="${FW / 2 - 8}" y="2" width="16" height="5" ${s}/>
    <rect x="${FW / 2 - 18}" y="${FH - 16}" width="36" height="14" ${s}/><rect x="${FW / 2 - 8}" y="${FH - 7}" width="16" height="5" ${s}/>`;
}
// Same convention as the club's own diagrams: solid white = pass, dashed white = player movement.
const ARROW = { pass: 'stroke="#fff" stroke-width=".8"', run: 'stroke="#fff" stroke-width=".8" stroke-dasharray="1.8 1.1"', press: 'stroke="#ff3b30" stroke-width="1.3"', drop: 'stroke="#cfe3d5" stroke-width=".7" stroke-dasharray=".5 .9"' };
const HEAD = { pass: "#fff", run: "#fff", press: "#ff3b30", drop: "#cfe3d5" };
let sceneId = 0;
function sceneSVG(key, big) {
  const s = SC[key]; if (!s) return "";
  const id = "s" + (sceneId++);
  const defs = `<defs>${Object.entries(HEAD).map(([k, c]) => `<marker id="${id}${k}" viewBox="0 0 6 6" refX="5" refY="3" markerWidth="3.2" markerHeight="3.2" orient="auto"><path d="M0 0L6 3L0 6z" fill="${c}"/></marker>`).join("")}</defs>`;
  const [z0, z1] = s.zone, [zx0, zx1] = s.zoneX || [0, 1];
  const zone = `<rect class="zone" x="${fx(zx0)}" y="${fy(z0)}" width="${(fx(zx1) - fx(zx0)).toFixed(2)}" height="${(fy(z1) - fy(z0)).toFixed(2)}" fill="rgba(255,210,63,.16)" stroke="rgba(255,210,63,.75)" stroke-width=".4" stroke-dasharray="1.5 1"/>`;
  const arrows = s.arrows.map(([x1, y1, x2, y2, t]) => {
    const X1 = +fx(x1), Y1 = +fy(y1), X2 = +fx(x2), Y2 = +fy(y2), L = Math.hypot(X2 - X1, Y2 - Y1) || 1, k = Math.max(0, (L - 2.8) / L);
    return `<line class="arr" x1="${X1}" y1="${Y1}" x2="${(X1 + (X2 - X1) * k).toFixed(2)}" y2="${(Y1 + (Y2 - Y1) * k).toFixed(2)}" ${ARROW[t]} marker-end="url(#${id}${t})" stroke-linecap="round"/>`;
  }).join("");
  const shapes = (s.shapes || []).map(nums => {
    const pts = nums.map(n => s.us[n]).filter(Boolean).map(([x, y]) => fx(x) + "," + fy(y)).join(" ");
    return `<polygon points="${pts}" fill="rgba(225,6,0,.22)" stroke="#ff8a80" stroke-width=".6" stroke-linejoin="round"/>`;
  }).join("");
  const lines = (s.lines || []).map(nums => {
    const pts = nums.map(n => s.us[n]).filter(Boolean).map(([x, y]) => fx(x) + "," + fy(y)).join(" ");
    return `<polyline points="${pts}" fill="none" stroke="rgba(255,255,255,.55)" stroke-width=".5" stroke-dasharray="1 .8"/>`;
  }).join("");
  const r = big ? 2.6 : 2.4;
  const them = s.them.map(([x, y]) => `<circle cx="${fx(x)}" cy="${fy(y)}" r="${r - .3}" fill="#141414" stroke="#fff" stroke-width=".45"/>`).join("");
  const us = Object.entries(s.us).map(([n, [x, y]]) => `<g><circle cx="${fx(x)}" cy="${fy(y)}" r="${r}" fill="#e10600" stroke="#fff" stroke-width=".45"/>${big ? `<text x="${fx(x)}" y="${fy(y)}" fill="#fff" text-anchor="middle" dominant-baseline="central" style="font:700 2.5px Karla,sans-serif">${n}</text>` : ""}</g>`).join("");
  const [bx, by] = s.ball;
  const ball = `<circle cx="${(+fx(bx) + 2.6).toFixed(2)}" cy="${(+fy(by) - 2.2).toFixed(2)}" r="1.3" fill="#fff" stroke="#141414" stroke-width=".35"/>` +
    (s.win ? `<circle class="pulse" cx="${fx(bx)}" cy="${fy(by)}" r="4.5" fill="none" stroke="#ffd23f" stroke-width=".6"/>` : "");
  return `<svg viewBox="0 0 ${FW} ${FH}" role="img" aria-label="${esc(s.label)}">${defs}${field()}${zone}${shapes}${lines}${them}${arrows}${us}${ball}</svg>`;
}
const legendHTML = () => `<span><i class="lg us"></i>Firebirds</span><span><i class="lg them"></i>Opponent</span><span><i class="lg ball"></i>Ball</span>
  <span><i class="la pass"></i>Pass</span><span><i class="la run"></i>Movement</span><span><i class="la press"></i>Press</span><span><i class="la drop"></i>Recover / drop</span><span><i class="lz"></i>Key zone</span><span><i class="ltri"></i>Superiority</span><span class="dir">Attacking ↑</span>`;

window.FSCBoard = { sceneSVG, legendHTML };
}
