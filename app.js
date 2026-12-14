// ================= CONFIGURAÇÃO =================
// Tudo aqui é PÚBLICO: nunca coloque senhas, tokens ou webhooks.
const CONFIG = {
  NOME_DA_LOJA: "Redragon",
  SUBTITULO_LOJA: "Site em construção.",
  CANAL_ATENDIMENTO: "discord", // "whatsapp" ou "discord"
  WHATSAPP_NUMERO: "5500000000000", // DDI + DDD + número (apenas dígitos)
  DISCORD_LINK: "https://discord.gg/ytfR8S7qCG",

  // Pix
  PIX_CHAVE: "77eec55b-d4b1-4354-9c5a-8d2edb7d7c81",
  PIX_QR_CODE_URL: "", // ex: "./qrcode.png"

  LOGIN_CONFIG: {
    CLIENT_ID: "1549753910284259420",
    REDIRECT_URI: "https://pyrodragon.vercel.app"
  },

  // IDs de conta do Discord com acesso ao painel
  PAINEL_CONFIG: {
    DEV_USER_IDS: ["1493415169051852882"]
  },

  MAX_FOTO_MB: 2
};
// ================================================

const STORAGE_KEY_USER = "redragon_discord_session_v1";

const DOMINIOS_BLOQUEADOS = new Set([
  "bit.ly", "tinyurl.com", "t.co", "goo.gl", "ow.ly", "is.gd", "buff.ly",
  "cutt.ly", "rb.gy", "grabify.link", "iplogger.org", "blasze.com", "2no.co", "yip.su"
]);

const state = {
  produtos: [],
  categoriaAtiva: "Todos",
  busca: "",
  usuario: null,
  itemAberto: null,
  senhasReveladas: new Set(),
  redirecionandoLogin: false
};

const $ = (id) => document.getElementById(id);

const el = {
  storeName: $("store-name"),
  heroTitle: $("hero-title"),
  heroSubtitle: $("hero-subtitle"),
  footerStore: $("footer-store"),
  searchInput: $("search-input"),
  filters: $("category-filters"),
  loginBtn: $("discord-login-btn"),
  logoutBtn: $("discord-logout-btn"),
  userSession: $("user-session"),
  userBadge: $("user-badge"),
  devPanel: $("dev-panel"),
  devStatusText: $("dev-status-text"),
  devAddForm: $("dev-add-form"),
  devTitulo: $("dev-titulo"),
  devSenha: $("dev-senha"),
  devCategoria: $("dev-categoria"),
  devStatus: $("dev-status"),
  devImagem: $("dev-imagem"),
  devImagemArquivo: $("dev-imagem-arquivo"),
  devDestaque: $("dev-destaque"),
  devDescricao: $("dev-descricao"),
  devFeedback: $("dev-feedback"),
  devItemsList: $("dev-items-list"),
  copyJsonBtn: $("copy-json-btn"),
  highlightsSection: $("highlights-section"),
  highlightsGrid: $("highlights-grid"),
  catalogCount: $("catalog-count"),
  grid: $("catalog-grid"),
  modal: $("product-modal"),
  modalClose: $("modal-close"),
  modalMedia: $("modal-media"),
  modalCategory: $("modal-category"),
  modalStatus: $("modal-status"),
  modalFeatured: $("modal-featured"),
  modalTitle: $("modal-title"),
  modalDesc: $("modal-description"),
  pixBox: $("pix-box"),
  pixKeyText: $("pix-key-text"),
  copyPixBtn: $("copy-pix-btn"),
  pixQrWrap: $("pix-qr-wrap"),
  pixQrImg: $("pix-qr-img"),
  notifyBtn: $("modal-notify-btn"),
  notifyFeedback: $("notify-feedback"),
  modalBuyBtn: $("modal-buy-btn")
};

function escaparTexto(valor) {
  return String(valor ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function mostrarAvisoDev(mensagem, sucesso = false) {
  el.devFeedback.hidden = false;
  el.devFeedback.textContent = mensagem;
  el.devFeedback.classList.toggle("ok", sucesso);
}

function limparAvisoDev() {
  el.devFeedback.hidden = true;
  el.devFeedback.textContent = "";
  el.devFeedback.classList.remove("ok");
}

function validarFotoUrl(url) {
  const limpo = String(url || "").trim();
  if (!limpo) return { ok: true, valor: "" };
  try {
    const parsed = new URL(limpo, window.location.href);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return { ok: false, erro: "Use apenas links http:// ou https:// para a foto." };
    }
    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
    if (DOMINIOS_BLOQUEADOS.has(host)) {
      return { ok: false, erro: "Links encurtados ou suspeitos de spam não são permitidos." };
    }
    return { ok: true, valor: parsed.href };
  } catch {
    return { ok: false, erro: "Link de foto inválido." };
  }
}

function urlImagemSegura(url) {
  const limpo = String(url || "").trim();
  if (!limpo) return "";
  if (limpo.startsWith("data:image/")) {
    const permitida = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-zA-Z0-9+/=]+$/i.test(limpo);
    return permitida ? limpo : "";
  }
  const validacao = validarFotoUrl(limpo);
  return validacao.ok ? validacao.valor : "";
}

function lerArquivoImagemComoDataUrl(arquivo) {
  return new Promise((resolve, reject) => {
    if (!arquivo) return resolve("");
    if (!arquivo.type || !arquivo.type.startsWith("image/")) {
      return reject(new Error("Selecione apenas arquivos de imagem."));
    }
    const limiteBytes = (Number(CONFIG.MAX_FOTO_MB) || 2) * 1024 * 1024;
    if (arquivo.size > limiteBytes) {
      return reject(new Error(`A imagem deve ter no máximo ${CONFIG.MAX_FOTO_MB || 2} MB.`));
    }
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Não foi possível ler a imagem escolhida."));
    reader.readAsDataURL(arquivo);
  });
}

function getLoginClientId() {
  return String(CONFIG.LOGIN_CONFIG?.CLIENT_ID || "").trim();
}

function getLoginRedirectUri() {
  return String(CONFIG.LOGIN_CONFIG?.REDIRECT_URI || "").trim();
}

function isDevLogado() {
  if (!state.usuario?.id) return false;
  return CONFIG.PAINEL_CONFIG.DEV_USER_IDS.includes(String(state.usuario.id));
}

function aplicarIdentidade() {
  document.title = CONFIG.NOME_DA_LOJA;
  el.storeName.textContent = CONFIG.NOME_DA_LOJA;
  el.heroTitle.textContent = CONFIG.NOME_DA_LOJA;
  el.heroSubtitle.textContent = CONFIG.SUBTITULO_LOJA;
  el.footerStore.textContent = CONFIG.NOME_DA_LOJA;
}

function iniciarLoginDiscord() {
  if (state.usuario || state.redirecionandoLogin) return;
  const clientId = getLoginClientId();
  if (!clientId) {
    alert("Configure LOGIN_CONFIG.CLIENT_ID.");
    return;
  }
  state.redirecionandoLogin = true;
  el.loginBtn.disabled = true;
  el.loginBtn.textContent = "Redirecionando...";
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: getLoginRedirectUri(),
    response_type: "token",
    scope: "identify"
  });
  window.location.href = `https://discord.com/oauth2/authorize?${params}`;
}

function sairDiscord() {
  state.usuario = null;
  state.redirecionandoLogin = false;
  state.senhasReveladas.clear();
  localStorage.removeItem(STORAGE_KEY_USER);
  atualizarInterfaceAuth();
}

function lerSessaoSalva() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY_USER));
    if (parsed?.id) {
      return { id: String(parsed.id), username: String(parsed.username || "Usuário Discord") };
    }
  } catch {
    return null;
  }
  return null;
}

async function processarTokenDiscordDaUrl() {
  state.usuario = lerSessaoSalva();
  const hash = window.location.hash || "";
  if (!hash.includes("access_token=")) return;

  const token = new URLSearchParams(hash.slice(1)).get("access_token");
  history.replaceState(null, "", window.location.pathname + window.location.search);
  if (!token) return;

  try {
    const resp = await fetch("https://discord.com/api/users/@me", {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!resp.ok) return;
    const dados = await resp.json();
    state.usuario = {
      id: String(dados.id),
      username: dados.global_name || dados.username || "Usuário Discord"
    };
    localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(state.usuario));
  } catch {
    // mantém a sessão salva
  }
}

function atualizarInterfaceAuth() {
  if (state.usuario) {
    el.loginBtn.hidden = true;
    el.userSession.hidden = false;
    el.userBadge.textContent = `${state.usuario.username}${isDevLogado() ? " [DEV]" : ""}`;
  } else {
    el.loginBtn.hidden = false;
    el.loginBtn.disabled = state.redirecionandoLogin;
    if (!state.redirecionandoLogin) el.loginBtn.textContent = "Entrar com Discord";
    el.userSession.hidden = true;
    el.userBadge.textContent = "";
  }

  if (isDevLogado()) {
    el.devPanel.hidden = false;
    el.devStatusText.textContent = `Acesso liberado para ID ${state.usuario.id}.`;
    renderListaDev();
  } else {
    el.devPanel.hidden = true;
    el.devItemsList.innerHTML = "";
  }
}

function atualizarTudo() {
  renderFiltros();
  renderProdutos();
  renderListaDev();
}

function apagarItemDoEstoque(idx) {
  const item = state.produtos[idx];
  if (!confirm(`Excluir "${item.titulo}"?`)) return;
  if (state.itemAberto === item) fecharModal();
  state.senhasReveladas.clear();
  state.produtos.splice(idx, 1);
  atualizarTudo();
}

function renderListaDev() {
  if (!isDevLogado()) return;
  el.devItemsList.innerHTML = "";

  state.produtos.forEach((item, idx) => {
    const itemKey = String(item.id || idx);
    const senhaVisivel = state.senhasReveladas.has(itemKey);
    const senhaTexto = item.senha ? (senhaVisivel ? item.senha : "••••••••") : "(sem senha)";

    const row = document.createElement("div");
    row.className = "dev-item-row";
    row.innerHTML = `
      <div>
        <strong>${escaparTexto(item.titulo)}</strong>
        <span> • ${escaparTexto(item.categoria || "Geral")}</span>
        <span> ${item.destaque ? "★ Destaque" : ""}</span>
        <div class="dev-pass-wrap">
          <span>Senha:</span>
          <code class="dev-pass-code">${escaparTexto(senhaTexto)}</code>
        </div>
      </div>
      <div class="dev-item-actions">
        ${item.senha ? `<button type="button" class="btn btn-secondary btn-sm" data-acao="senha">${senhaVisivel ? "Ocultar Senha" : "Ver Senha"}</button>` : ""}
        <button type="button" class="btn btn-secondary btn-sm" data-acao="destaque">${item.destaque ? "Tirar Destaque" : "Destacar"}</button>
        <button type="button" class="btn btn-danger btn-sm" data-acao="excluir">Excluir</button>
      </div>
    `;

    row.querySelector('[data-acao="senha"]')?.addEventListener("click", () => {
      if (senhaVisivel) state.senhasReveladas.delete(itemKey);
      else state.senhasReveladas.add(itemKey);
      renderListaDev();
    });
    row.querySelector('[data-acao="destaque"]').addEventListener("click", () => {
      item.destaque = !item.destaque;
      atualizarTudo();
    });
    row.querySelector('[data-acao="excluir"]').addEventListener("click", () => apagarItemDoEstoque(idx));

    el.devItemsList.appendChild(row);
  });
}

function montarLinkAtendimento(item) {
  if (CONFIG.CANAL_ATENDIMENTO === "discord") return CONFIG.DISCORD_LINK;
  const texto = `Olá! Vim pelo ${CONFIG.NOME_DA_LOJA} sobre o item: ${item.titulo}.`;
  const numero = String(CONFIG.WHATSAPP_NUMERO || "").replace(/\D/g, "");
  return `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
}

async function avisarPagamentoParaDono(item) {
  el.notifyFeedback.hidden = false;
  el.notifyFeedback.textContent = "Enviando aviso...";
  el.notifyBtn.disabled = true;

  const comprador = state.usuario
    ? `${state.usuario.username} (ID: ${state.usuario.id})`
    : "Visitante não logado";

  const content = [
    `🔔 **Novo aviso de pagamento — ${CONFIG.NOME_DA_LOJA}**`,
    `**Item:** ${item.titulo}`,
    `**Categoria:** ${item.categoria || "Geral"}`,
    `**Quem avisou:** ${comprador}`,
    `**Hora:** ${new Date().toLocaleString("pt-BR")}`
  ].join("\n");

  try {
    const resp = await fetch("/api/avisar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content })
    });
    if (!resp.ok) throw new Error("Falha ao enviar aviso");
    el.notifyFeedback.textContent = "Aviso enviado! Agora chame no Atendimento com o comprovante para liberar.";
  } catch {
    el.notifyFeedback.textContent = "Não foi possível enviar o aviso automático agora. Chame no Atendimento direto.";
  } finally {
    setTimeout(() => (el.notifyBtn.disabled = false), 10000);
  }
}

function configurarPixNoModal() {
  const chave = String(CONFIG.PIX_CHAVE || "").trim();
  const qrUrl = urlImagemSegura(CONFIG.PIX_QR_CODE_URL);

  el.pixBox.hidden = !chave && !qrUrl;
  el.pixKeyText.textContent = chave || "QR Code disponível abaixo";
  el.copyPixBtn.hidden = !chave;
  el.pixQrWrap.hidden = !qrUrl;
  if (qrUrl) el.pixQrImg.src = qrUrl;
  else el.pixQrImg.removeAttribute("src");
}

function renderFiltros() {
  const categorias = ["Todos", ...new Set(state.produtos.map((p) => p.categoria).filter(Boolean))];
  if (!categorias.includes(state.categoriaAtiva)) state.categoriaAtiva = "Todos";
  el.filters.innerHTML = "";

  categorias.forEach((cat) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `filter-btn ${state.categoriaAtiva === cat ? "active" : ""}`;
    btn.textContent = cat;
    btn.addEventListener("click", () => {
      state.categoriaAtiva = cat;
      renderFiltros();
      renderProdutos();
    });
    el.filters.appendChild(btn);
  });
}

function filtrarProdutos() {
  const termo = state.busca.trim().toLowerCase();
  return state.produtos.filter((item) => {
    const bateCategoria = state.categoriaAtiva === "Todos" || item.categoria === state.categoriaAtiva;
    const bateBusca = !termo || [item.titulo, item.categoria, item.descricao]
      .some((campo) => String(campo || "").toLowerCase().includes(termo));
    return bateCategoria && bateBusca;
  });
}

function criarThumb(item, comRibbon = false) {
  const ribbon = comRibbon && item.destaque ? `<span class="card-ribbon">Destaque</span>` : "";
  const imgUrl = urlImagemSegura(item.imagem);
  if (imgUrl) {
    return `${ribbon}<img src="${escaparTexto(imgUrl)}" alt="${escaparTexto(item.titulo)}" loading="lazy" />`;
  }
  return `${ribbon}<span>Sem imagem</span>`;
}

function criarCard(item, modoDestaque = false) {
  const card = document.createElement("article");
  card.className = `card ${item.destaque ? "is-featured" : ""}`;
  card.innerHTML = `
    <div class="card-thumb">${criarThumb(item, true)}</div>
    <div class="card-content">
      <div class="card-top">
        <span class="badge">${escaparTexto(item.categoria || "Geral")}</span>
        <span class="status-pill">${escaparTexto(item.status || "Disponível")}</span>
      </div>
      <h3 class="card-title">${escaparTexto(item.titulo)}</h3>
      <p class="card-desc">${escaparTexto(item.descricao || "")}</p>
      <div class="card-footer">
        <button type="button" class="btn btn-secondary">${modoDestaque ? "Destaque" : "Abrir"}</button>
      </div>
    </div>
  `;
  card.querySelector("button").addEventListener("click", () => abrirModal(item));
  return card;
}

function renderProdutos() {
  const lista = filtrarProdutos();
  const destaques = lista.filter((item) => item.destaque);

  el.catalogCount.textContent = `${lista.length} ${lista.length === 1 ? "item" : "itens"}`;
  el.highlightsSection.hidden = !destaques.length;
  el.highlightsGrid.innerHTML = "";
  destaques.forEach((item) => el.highlightsGrid.appendChild(criarCard(item, true)));

  el.grid.innerHTML = "";
  if (!lista.length) {
    el.grid.innerHTML = `<div class="empty-state">Nenhum item encontrado.</div>`;
    return;
  }
  lista.forEach((item) => el.grid.appendChild(criarCard(item)));
}

function abrirModal(item) {
  state.itemAberto = item;
  el.notifyFeedback.hidden = true;
  el.notifyFeedback.textContent = "";
  el.modalMedia.innerHTML = criarThumb(item);
  el.modalCategory.textContent = item.categoria || "Geral";
  el.modalStatus.textContent = item.status || "Disponível";
  el.modalFeatured.hidden = !item.destaque;
  el.modalTitle.textContent = item.titulo;
  el.modalDesc.textContent = item.descricao || "";
  el.modalBuyBtn.href = montarLinkAtendimento(item);
  configurarPixNoModal();
  el.modal.hidden = false;
}

function fecharModal() {
  state.itemAberto = null;
  el.modal.hidden = true;
}

async function carregarProdutos() {
  try {
    const resp = await fetch("./produtos.json", { cache: "no-store" });
    if (!resp.ok) throw new Error("Falha ao carregar produtos.json");
    const dados = await resp.json();
    state.produtos = Array.isArray(dados) ? dados : [];
    atualizarTudo();
  } catch {
    el.highlightsSection.hidden = true;
    el.catalogCount.textContent = "0 itens";
    el.grid.innerHTML = `<div class="empty-state">Não foi possível carregar os itens.</div>`;
  }
}

el.copyPixBtn.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(CONFIG.PIX_CHAVE);
    el.notifyFeedback.hidden = false;
    el.notifyFeedback.textContent = "Chave Pix copiada!";
  } catch {
    prompt("Copie a chave Pix:", CONFIG.PIX_CHAVE);
  }
});

el.notifyBtn.addEventListener("click", () => {
  if (state.itemAberto) avisarPagamentoParaDono(state.itemAberto);
});

el.devAddForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!isDevLogado()) return;
  limparAvisoDev();

  const titulo = el.devTitulo.value.trim();
  const senha = el.devSenha.value.trim();
  const linkFoto = el.devImagem.value.trim();
  const arquivoFoto = el.devImagemArquivo.files?.[0];

  if (!titulo || !senha) {
    mostrarAvisoDev("Preencha o nome da conta e a senha da conta.");
    return;
  }

  let imagemFinal = "";
  if (arquivoFoto) {
    try {
      imagemFinal = await lerArquivoImagemComoDataUrl(arquivoFoto);
    } catch (err) {
      mostrarAvisoDev(err.message || "Falha ao carregar a imagem.");
      return;
    }
  } else if (linkFoto) {
    const validacao = validarFotoUrl(linkFoto);
    if (!validacao.ok) {
      mostrarAvisoDev(validacao.erro);
      return;
    }
    imagemFinal = validacao.valor;
  }

  state.produtos.push({
    id: `item-${Date.now()}`,
    titulo,
    senha,
    categoria: el.devCategoria.value.trim() || "Geral",
    status: el.devStatus.value.trim() || "Disponível",
    destaque: el.devDestaque.checked,
    imagem: imagemFinal,
    descricao: el.devDescricao.value.trim()
  });
  el.devAddForm.reset();
  el.devStatus.value = "Disponível";
  atualizarTudo();
  mostrarAvisoDev("Conta adicionada! Guarde a senha em outro lugar (ela não vai pro JSON) e salve o produtos.json no GitHub.", true);
});

el.copyJsonBtn.addEventListener("click", async () => {
  if (!isDevLogado()) return;
  // as senhas ficam de fora do arquivo público
  const json = JSON.stringify(state.produtos.map(({ senha, ...item }) => item), null, 2);
  try {
    await navigator.clipboard.writeText(json);
    alert("JSON copiado (sem senhas)! Cole no seu produtos.json no GitHub.");
  } catch {
    prompt("Copie o JSON abaixo:", json);
  }
});

el.loginBtn.addEventListener("click", iniciarLoginDiscord);
el.logoutBtn.addEventListener("click", sairDiscord);
el.searchInput.addEventListener("input", (e) => {
  state.busca = e.target.value;
  renderProdutos();
});
el.modalClose.addEventListener("click", fecharModal);
el.modal.addEventListener("click", (e) => {
  if (e.target === el.modal) fecharModal();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !el.modal.hidden) fecharModal();
});
window.addEventListener("pageshow", (e) => {
  if (e.persisted) location.reload();
});

async function iniciarApp() {
  aplicarIdentidade();
  await processarTokenDiscordDaUrl();
  atualizarInterfaceAuth();
  await carregarProdutos();
}

iniciarApp();
