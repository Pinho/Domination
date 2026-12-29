// Menu, sala online (PeerJS) e computador, usados pelo Ludo e pelo Dominó
function Sala(J) {
  const $ = id => document.getElementById(id);
  document.body.innerHTML = `<div id="menu" class="box"><h1>${J.titulo}</h1>
    <input id="nome" placeholder="Seu nome" maxlength="12">
    <select id="qtd"><option value="1">1 computador</option><option value="2">2 computadores</option><option value="3" selected>3 computadores</option></select>
    <button id="solo">Jogar contra o computador</button><button id="criar">Criar sala online</button>
    <input id="cod" placeholder="Código da sala" autocapitalize="off"><button id="entrar">Entrar na sala</button>
    <p>${J.regras}</p><a href="index.html">🏠 Todos os jogos</a></div>
    <div id="sala" class="box" hidden><p id="info"></p><button id="comecar" hidden>Começar partida</button><button onclick="location.reload()">Sair</button></div>
    <div id="jogo" hidden><div><button onclick="location.reload()">☰ Menu</button> <button onclick="Som.mudo=!Som.mudo;this.textContent=Som.mudo?'🔇':'🔊'">🔊</button> <button id="denovo" hidden>Jogar de novo</button></div><p id="msg"></p><div id="mesa"></div><div id="hist"></div></div>`;
  if (J.max === 2) { $('qtd').innerHTML = '<option value="1">1 computador</option>'; $('qtd').hidden = true; }
  if (J.opcoes) $('qtd').insertAdjacentHTML('beforebegin', `<select id="modo">${J.opcoes.map(o => `<option>${o}</option>`).join('')}</select>`);
  let G, P = [], host = null, timer, placar, hist = [];
  const nome = () => $('nome').value.replace(/[<>&"']/g, '').trim() || 'Jogador';
  const tela = t => ['menu', 'sala', 'jogo'].forEach(x => $(x).hidden = x !== t);
  const send = a => host ? host.send(a) : acao(0, a);
  let antes = null;
  const desenha = v => {
    if (antes) {
      if (v.fim && !antes.fim) Som.vitoria();
      else if (!v.fim && v.turn === v.eu && antes.turn !== v.eu) Som.vez();
    }
    if (J.som && antes && antes.msg !== v.msg) Som.pedra();
    antes = { fim: v.fim, turn: v.turn, msg: v.msg };
    tela('jogo');
    $('msg').textContent = v.msg + (v.fim ? '' : v.turn === v.eu ? ' Sua vez.' : ` Vez de ${v.nomes[v.turn]}.`);
    $('denovo').hidden = !!host || !v.fim;
    J.desenha(v, $('mesa'), send);
    $('hist').innerHTML = v.hist.slice(0, -1).reverse().map(m => `<div>${m}</div>`).join('');
  };
  const ver = i => ({ ...J.ver(G, i), eu: i, turn: G.turn, fim: G.fim, msg: G.msg, hist, nomes: P.map(p => p.nome) });
  function atualiza() {
    if (hist.at(-1) !== G.msg) hist = [...hist, G.msg].slice(-4);
    P.forEach((p, i) => p.c && p.c.send(ver(i)));
    desenha(ver(0));
    clearTimeout(timer);
    if (!G.fim && P[G.turn].bot) timer = setTimeout(() => acao(G.turn, J.bot(G)), 1400);
  }
  function acao(i, a) { if (G && !G.fim && i === G.turn && J.agir(G, i, a, P.map(p => p.nome))) atualiza(); }
  function comecar() {
    if (P.length < 2) return $('info').textContent += ' Espere pelo menos um amigo.';
    hist = [];
    G = J.novo(P.length, placar = placar || P.map(() => 0), J.opcoes && $('modo').value);
    atualiza();
  }
  $('comecar').onclick = $('denovo').onclick = comecar;
  $('solo').onclick = () => {
    P = [{ nome: nome() }];
    for (let i = 1; i <= +$('qtd').value; i++) P.push({ nome: 'PC ' + i, bot: true });
    comecar();
  };
  const erro = e => $('info').textContent = `Falha na conexão (${e.type}). Saia e tente de novo.`;
  $('criar').onclick = () => {
    const cod = Math.random().toString(36).slice(2, 7), peer = new Peer(J.id + cod);
    const lista = () => $('info').textContent = `Código: ${cod}. Na sala: ${P.map(p => p.nome).join(', ')}.`;
    P = [{ nome: nome() }]; tela('sala'); $('info').textContent = 'Criando sala...';
    peer.on('error', erro);
    peer.on('open', () => { lista(); $('comecar').hidden = false; });
    peer.on('connection', c => {
      c.on('data', m => {
        if (m.entrar === undefined) return acao(P.findIndex(p => p.c === c), m);
        if (G || P.length >= (J.max || 4)) return c.close();
        P.push({ nome: String(m.entrar).replace(/[<>&"']/g, '').slice(0, 12), c }); lista();
      });
      c.on('close', () => {
        const i = P.findIndex(p => p.c === c);
        if (i < 0) return;
        if (!G) { P.splice(i, 1); return lista(); }
        P[i].c = null; P[i].bot = true; atualiza();
      });
    });
  };
  $('entrar').onclick = () => {
    const cod = $('cod').value.trim().toLowerCase();
    if (!cod) return $('cod').focus();
    const peer = new Peer();
    tela('sala'); $('info').textContent = 'Conectando...';
    peer.on('error', erro);
    peer.on('open', () => {
      host = peer.connect(J.id + cod, { reliable: true });
      host.on('open', () => { host.send({ entrar: nome() }); $('info').textContent = 'Conectado. Aguardando o anfitrião.'; });
      host.on('data', desenha);
      host.on('close', () => { tela('sala'); $('info').textContent = 'A sala foi fechada ou está cheia.'; });
    });
  };
}

// sons gerados pelo navegador (liberados no primeiro toque)
const Som = (() => {
  let ac;
  addEventListener('pointerdown', () => { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); });
  const pode = () => ac && !api.mudo;
  const nota = (f, t = 0, dur = .25, vol = .15) => {
    if (!pode()) return;
    const o = ac.createOscillator(), g = ac.createGain(), i = ac.currentTime + t;
    o.type = 'triangle'; o.frequency.value = f;
    g.gain.setValueAtTime(vol, i); g.gain.exponentialRampToValueAtTime(.001, i + dur);
    o.connect(g).connect(ac.destination); o.start(i); o.stop(i + dur);
  };
  const batida = (f, t = 0, dur = .07, vol = 1) => {   // estalo de madeira/osso
    if (!pode()) return;
    const n = ac.sampleRate * dur | 0, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 6;
    const s = ac.createBufferSource(), p = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = b; p.type = 'bandpass'; p.frequency.value = f; p.Q.value = 1.5; g.gain.value = vol;
    s.connect(p).connect(g).connect(ac.destination); s.start(ac.currentTime + t);
  };
  const api = {
    mudo: false,
    pedra: (t = 0) => { batida(1900, t); batida(350, t, .09); },
    dado: () => [0, .07, .13, .22, .34].forEach(t => batida(1200 + Math.random() * 1200, t, .05, .8)),
    passo: t => nota(420 + Math.random() * 60, t, .08),
    captura: t => [500, 330, 200].forEach((f, i) => nota(f, t + i * .09)),
    comprar: () => batida(900, 0, .15, .7),
    vez: () => nota(660, .4, .3, .08),
    vitoria: () => [523, 659, 784, 1047].forEach((f, i) => nota(f, .3 + i * .14, .4))
  };
  return api;
})();
const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
const anima = (el, quadros, opcoes) => !calmo && el && el.animate(quadros, opcoes);

// tabuleiro 8x8 de Damas e Xadrez: toque na peça e depois no destino
function Tabuleiro8(mesa, v, pinta, send) {
  const minha = v.turn === v.eu && !v.fim, ordem = [...Array(64).keys()];
  if (v.eu === 1) ordem.reverse();
  mesa.innerHTML = '<div class="b"></div>';
  const desenha = sel => {
    mesa.firstChild.innerHTML = '';
    ordem.forEach(k => {
      const b = document.createElement('button'), lance = v.lances.find(l => l.de === sel && l.para === k);
      b.className = ((k % 8 + (k / 8 | 0)) % 2 ? 'e ' : '') + (k === sel ? 's ' : '') + (lance ? 'd' : '');
      pinta(b, v.t[k]);
      b.onclick = () => { if (!minha) return; if (lance) send(lance); else if (v.lances.some(l => l.de === k)) desenha(k); };
      mesa.firstChild.append(b);
    });
  };
  desenha(-1);
}
