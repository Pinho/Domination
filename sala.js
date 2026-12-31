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
  // arte e cores do menu de cada jogo (Ludo e Dominó já têm as suas)
  const chave = J.id.replace('-gp-', ''), proprio = J.titulo.includes('<svg'), tema = TEMAS[chave];
  if (!proprio && tema) {
    const [c1, c2, simbolos] = tema;
    document.body.style.background = `radial-gradient(ellipse at 50% 20%, ${c1}, ${c2} 70%) fixed`;
    const h = document.querySelector('#menu h1');
    h.insertAdjacentHTML('beforebegin', `<div class="arte">${simbolos.split(' ').map((x, i) => `<span style="--r:${(i - 1) * 16}deg;--d:${i * .12}s">${x}</span>`).join('')}</div>`);
  }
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
    if (J.som && antes && antes.msg !== v.msg) Som.evento(v.msg);
    antes = { fim: v.fim, turn: v.turn, msg: v.msg };
    tela('jogo');
    $('msg').textContent = v.msg + (v.fim || J.livre ? '' : v.turn === v.eu ? ' Sua vez.' : ` Vez de ${v.nomes[v.turn]}.`);
    $('denovo').hidden = !!host || !v.fim;
    J.desenha(v, $('mesa'), send);
    if (!proprio) efeitos($('mesa'), v);
    $('hist').innerHTML = v.hist.slice(0, -1).reverse().map(m => `<div>${m}</div>`).join('');
  };
  const ver = i => ({ ...J.ver(G, i), eu: i, turn: G.turn, fim: G.fim, msg: G.msg, hist, nomes: P.map(p => p.nome) });
  function atualiza() {
    if (hist.at(-1) !== G.msg) hist = [...hist, G.msg].slice(-4);
    G.bots = P.map(p => !!p.bot);
    P.forEach((p, i) => p.c && p.c.send(ver(i)));
    desenha(ver(0));
    clearTimeout(timer);
    if (!G.fim && P[G.turn].bot) timer = setTimeout(() => acao(G.turn, J.bot(G)), 1400);
  }
  function acao(i, a) { if (G && !G.fim && (J.livre || i === G.turn) && J.agir(G, i, a, P.map(p => p.nome))) atualiza(); }
  function comecar() {
    if (P.length < 2) return $('info').textContent += ' Espere pelo menos um amigo.';
    hist = [];
    if (J.completa) while (!J.completa.includes(P.length)) P.push({ nome: 'PC ' + P.length, bot: true });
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
    boom: () => { batida(140, 0, .5, 3); batida(600, .02, .25, 1); },
    agua: () => { batida(2600, 0, .35, .5); nota(300, .05, .2, .08); },
    alerta: () => [740, 990].forEach((f, i) => nota(f, i * .12, .2, .2)),
    evento(m) {   // escolhe o som pelo que aconteceu
      if (/navio|mina!/.test(m)) api.boom();
      else if (/água/.test(m)) api.agua();
      else if (/STOP|Truco|Seis!|Nove!|Doze!|duvidou|bloqueou|acusou|Xeque/.test(m)) api.alerta();
      else if (/captur|levou|atacar/.test(m)) api.captura(0);
      else if (/rolou|tirou|palpitou/.test(m)) api.dado();
      else if (/comprou|mostrou/.test(m)) api.comprar();
      else api.pedra();
    },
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
      b.onclick = () => { if (!minha) return; if (lance && lance.promotion) {
          const caixa = document.createElement('p'); mesa.append(caixa);
          v.lances.filter(l => l.de === sel && l.para === k).forEach(l => { const x = document.createElement('button'); x.textContent = { q: 'Dama', r: 'Torre', b: 'Bispo', n: 'Cavalo' }[l.promotion]; x.onclick = () => send(l); caixa.append(x, ' '); });
        } else if (lance) send(lance); else if (v.lances.some(l => l.de === k)) desenha(k); };
      mesa.firstChild.append(b);
    });
  };
  desenha(-1);
}

const TEMAS = {
  ligue4: ['#2451c9', '#0b1530', '🔴 🟡 🔴'], velha: ['#6b3fa0', '#1d0f33', '❌ ⭕ ❌'], naval: ['#1d6fa5', '#06202f', '🚢 💥 ⚓'],
  general: ['#b4481a', '#2b1206', '🎲 🏆 🎲'], damas: ['#8a5a33', '#24150a', '⚪ 👑 ⚫'], xadrez: ['#5c7a44', '#1c2614', '♞ ♛ ♚'],
  gamao: ['#9c5b2c', '#2a1608', '🎲 🏁 🎲'], minado: ['#5a6b82', '#151c28', '🚩 💣 🚩'], truco: ['#1f8a5f', '#07281c', '♣️ ♥️ ♠️'],
  sueca: ['#2a66a0', '#0a1d33', '♦️ 👑 ♣️'], copas: ['#a3264d', '#2b0713', '♠️ ❤️ ♥️'], stop: ['#d9771a', '#331a03', '✏️ ⏱️ 📝'],
  palavra: ['#4a42c4', '#12103a', '🔴 🕵️ 🔵'], blefe: ['#6e3266', '#1c0a1a', '🎭 🪙 🗡️'], buraco: ['#14785a', '#052a1f', '🃏 ♥️ 🂡'],
  cidade: ['#2b3a7a', '#070a1c', '🌙 🔪 😇'],
  misterio: ['#4d4640', '#14110f', '🔍 🗝️ 🕯️']
};
// animações: compara a mesa com o desenho anterior e anima só o que mudou
function efeitos(mesa, v) {
  const itens = [...mesa.querySelectorAll('.g button, .b button, .ct, .j, td, #d button, .jogos button, .n span, #g i')];
  const agora = itens.map(e => e.className + e.innerHTML), antes = mesa.antes;
  mesa.antes = agora;
  itens.forEach((e, k) => {
    if (!antes) return anima(e, [{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'none' }], { duration: 250, delay: Math.min(k * 12, 600), fill: 'backwards' });
    if (antes[k] === agora[k]) return;
    if (/\bp[01]\b/.test(e.className) && e.closest('#t')) return anima(e, [{ transform: 'translateY(-260px)' }, { transform: 'none', offset: .75 }, { transform: 'translateY(-10px)', offset: .87 }, { transform: 'none' }], { duration: 450, easing: 'ease-in' });
    if (e.classList.contains('ct')) return anima(e, [{ transform: 'translateY(90px) rotate(-20deg) scale(1.3)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 320, easing: 'ease-out' });
    anima(e, [{ transform: 'scale(1.35)', filter: 'brightness(1.8)' }, { transform: 'none', filter: 'none' }], { duration: 320, easing: 'ease-out' });
  });
  const boom = /navio|mina!|Xeque/.test(v.msg) && mesa.ultima !== v.msg;
  mesa.ultima = v.msg;
  if (boom) anima(mesa, [0, -8, 7, -5, 3, 0].map(x => ({ translate: x + 'px 0' })), { duration: 350 });
}
