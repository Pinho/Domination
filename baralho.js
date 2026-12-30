// baralho e mesa usados por Truco, Sueca e Copas
const NAIPE = ['♦', '♠', '♥', '♣'];
function Baralho(valores) {
  const b = valores.flatMap(v => [0,1,2,3].map(n => ({ v, n })));
  for (let i = b.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}
const carta = c => `<span class="ct ${c.n % 2 ? '' : 'v'}">${c.v}<br>${NAIPE[c.n]}</span>`;
const segue = (mao, mesa) => { const k = mesa.length ? mao.map((c, i) => c.n === mesa[0].c.n ? i : -1).filter(i => i >= 0) : []; return k.length ? k : mao.map((c, i) => i); };
function Vazas(v, el, send) {
  const minha = v.turn === v.eu && !v.fim, N = v.nomes.length;
  el.innerHTML = `<p>${v.info}</p><div class="rodada">${v.nomes.map((n, i) => (v.eu + i) % N).map(j => { const p = v.mesa.find(x => x.j === j); return `<div class="${j === v.turn ? 'vez' : ''}">${p ? carta(p.c) : '<span class="ct vazia"></span>'}<small>${v.nomes[j]} (${v.cartas[j]})</small></div>`; }).join('')}</div><div class="mao"></div><div class="acoes"></div>`;
  const [, , mao, acoes] = el.children;
  v.mao.forEach((c, k) => { const b = document.createElement('button'); b.innerHTML = carta(c); b.disabled = !minha || !v.pode.includes(k); b.onclick = () => send({ k }); mao.append(b); });
  (minha ? v.acoes || [] : []).forEach(([t, r]) => { const b = document.createElement('button'); b.textContent = r; b.onclick = () => send({ t }); acoes.append(b); });
}
