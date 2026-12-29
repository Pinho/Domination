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
    <div id="jogo" hidden><div><button onclick="location.reload()">☰ Menu</button> <button id="denovo" hidden>Jogar de novo</button></div><p id="msg"></p><div id="mesa"></div><div id="hist"></div></div>`;
  let G, P = [], host = null, timer, placar, hist = [];
  const nome = () => $('nome').value.replace(/[<>&"']/g, '').trim() || 'Jogador';
  const tela = t => ['menu', 'sala', 'jogo'].forEach(x => $(x).hidden = x !== t);
  const send = a => host ? host.send(a) : acao(0, a);
  const desenha = v => {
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
    G = J.novo(P.length, placar = placar || P.map(() => 0));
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
        if (G || P.length >= 4) return c.close();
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
