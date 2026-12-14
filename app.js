// ================= CONFIGURAÇÃO =================
const CONFIG = {
  NOME_DA_LOJA: "Redragon",
  SUBTITULO_LOJA: "Site em construção.",
  CANAL_ATENDIMENTO: "discord", // "whatsapp" ou "discord"
  WHATSAPP_NUMERO: "5500000000000", // DDI + DDD + número (apenas dígitos)
  DISCORD_LINK: "https://discord.gg/ytfR8S7qCG",

  // Aviso automático quando alguém clicar em "Avisar que Vou Pagar"
  DISCORD_WEBHOOK_URL: "https://discord.com/api/webhooks/1582109147149639883/yXu26_gqSmgWYNCmIRlZQhrsYWDtnXzlZpKAGrpW3mhwBp516L08NnHv732YUIJl5WLD",

  // Pix (opcional: preencha para mostrar chave e QR Code no modal)
  PIX_CHAVE: "77eec55b-d4b1-4354-9c5a-8d2edb7d7c81",
  PIX_QR_CODE_URL: "",

  // --- PARTE 1: APENAS O LOGIN (CLIENT ID DO APP NO DISCORD PORTAL) ---
  LOGIN_CONFIG: {
    CLIENT_ID: "1549753910284259420",
    REDIRECT_URI: "https://pyrodragon.vercel.app"
  },

  // --- PARTE 2: APENAS O PAINEL DO DEV (SEU ID DE CONTA DO DISCORD) ---
  PAINEL_CONFIG: {
    DEV_USER_ID: "1549753910284259420",
    DEV_USER_IDS: ["1493415169051852882"]
  },

  // Limite de tamanho para foto enviada do dispositivo (em MB)
  MAX_FOTO_MB: 2
};
// ================================================

const STORAGE_KEY_USER = "redragon_discord_session_v1";
const STORAGE_KEY_STOCK = "redragon_estoque_local_v1";

const DOMINIOS_BLOQUEADOS = new Set([
  "bit.ly",
  "tinyurl.com",
  "t.co",
  "goo.gl",
  "ow.ly",
  "is.gd",
  "buff.ly",
  "cutt.ly",
  "rb.gy",
  "grabify.link",
  "iplogger.org",
  "blasze.com",
  "2no.co",
  "yip.su"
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

const el = {
  storeName: document.getElementById("store-name"),
  heroTitle: document.getElementById("hero-title"),
  heroSubtitle: document.getElementById("hero-subtitle"),
  footerStore: document.getElementById("footer-store"),
  searchInput: document.getElementById("search-input"),
  filters: document.getElementById("category-filters"),

  loginBtn: document.getElementById("discord-login-btn"),
  logoutBtn: document.getElementById("discord-logout-btn"),
  userSession: document.getElementById("user-session"),
  userBadge: document.getElementById("user-badge"),

  devPanel: document.getElementById("dev-panel"),
  devStatusText: document.getElementById("dev-status-text"),
  devAddForm: document.getElementById("dev-add-form"),
  devTitulo: document.getElementById("dev-titulo"),
  devSenha: document.getElementById("dev-senha"),
  devCategoria: document.getElementById("dev-categoria"),
  devStatus: document.getElementById("dev-status"),
  devImagem: document.getElementById("dev-imagem"),
  devImagemArquivo: document.getElementById("dev-imagem-arquivo"),
  devDestaque: document.getElementById("dev-destaque"),
  devDescricao: document.getElementById("dev-descricao"),
  devFeedback: document.getElementById("dev-feedback"),
  devItemsList: document.getElementById("dev-items-list"),
  copyJsonBtn: document.getElementById("copy-json-btn"),

  highlightsSection: document.getElementById("highlights-section"),
  highlightsGrid: document.getElementById("highlights-grid"),
  catalogCount: document.getElementById("catalog-count"),
  grid: document.getElementById("catalog-grid"),

  modal: document.getElementById("product-modal"),
  modalClose: document.getElementById("modal-close"),
  modalMedia: document.getElementById("modal-media"),
  modalCategory: document.getElementById("modal-category"),
  modalStatus: document.getElementById("modal-status"),
  modalFeatured: document.getElementById("modal-featured"),
  modalTitle: document.getElementById("modal-title"),
  modalDesc: document.getElementById("modal-description"),
  pixBox: document.getElementById("pix-box"),
  pixKeyText: document.getElementById("pix-key-text"),
  copyPixBtn: document.getElementById("copy-pix-btn"),
  pixQrWrap: document.getElementById("pix-qr-wrap"),
  pixQrImg: document.getElementById("pix-qr-img"),
  notifyBtn: document.getElementById("modal-notify-btn"),
  notifyFeedback: document.getElementById("notify-feedback"),
  modalBuyBtn: document.getElementById("modal-buy-btn")
};

function escaparTexto(valor) {
  return String(valor ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function salvarEstoqueLocal() {
  try {
    localStorage.setItem(STORAGE_KEY_STOCK, JSON.stringify(state.produtos));
  } catch {
    // Ignora falha de cota caso a imagem seja grande
  }
}

function lerEstoqueLocal() {
  const bruto = localStorage.getItem(STORAGE_KEY_STOCK);
  if (!bruto) return null;
  try {
    const parsed = JSON.parse(bruto);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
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
    if (!arquivo) {
      resolve("");
      return;
    }

    if (!arquivo.type || !arquivo.type.startsWith("image/")) {
      reject(new Error("Selecione apenas arquivos de imagem."));
      return;
    }

    const limiteBytes = (Number(CONFIG.MAX_FOTO_MB) || 2) * 1024 * 1024;
    if (arquivo.size > limiteBytes) {
      reject(new Error(`A imagem deve ter no máximo ${CONFIG.MAX_FOTO_MB || 2} MB.`));
      return;
    }

    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Não foi possível ler a imagem escolhida."));
    reader.readAsDataURL(arquivo);
  });
}

function getLoginClientId() {
  const id = String(CONFIG.LOGIN_CONFIG?.CLIENT_ID || "").trim();
  if (!id || id.startsWith("COLOQUE_AQUI")) return "";
  return id;
}

function getLoginRedirectUri() {
  return String(CONFIG.LOGIN_CONFIG?.REDIRECT_URI || "https://pyrodragon.vercel.app").trim();
}

function getPainelDevIds() {
  const lista = Array.isArray(CONFIG.PAINEL_CONFIG?.DEV_USER_IDS)
    ? CONFIG.PAINEL_CONFIG.DEV_USER_IDS
    : [];
  const unico = CONFIG.PAINEL_CONFIG?.DEV_USER_ID;
  return new Set(
    [...lista, unico]
      .map((id) => String(id || "").trim())
      .filter((id) => id && !id.startsWith("COLOQUE_AQUI"))
  );
}

function isDevLogado() {
  if (!state.usuario || !state.usuario.id) return false;
  return getPainelDevIds().has(String(state.usuario.id).trim());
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
    alert("Configure LOGIN_CONFIG.CLIENT_ID com o Client ID do seu aplicativo no Discord Developer Portal.");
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
  window.location.href = `https://discord.com/oauth2/authorize?${params.toString()}`;
}

function sairDiscord() {
  state.usuario = null;
  state.redirecionandoLogin = false;
  state.senhasReveladas.clear();
  localStorage.removeItem(STORAGE_KEY_USER);
  sessionStorage.removeItem("redragon_discord_user");
  el.loginBtn.disabled = false;
  el.loginBtn.textContent = "Entrar com Discord";
  atualizarInterfaceAuth();
}

function lerSessaoSalva() {
  const bruto = localStorage.getItem(STORAGE_KEY_USER) || sessionStorage.getItem("redragon_discord_user");
  if (!bruto) return null;
  try {
    const parsed = JSON.parse(bruto);
    if (parsed && parsed.id) {
      return {
        id: String(parsed.id),
        username: String(parsed.username || "Usuário Discord")
      };
    }
  } catch {
    return null;
  }
  return null;
}

async function processarTokenDiscordDaUrl() {
  const hash = window.location.hash || "";
  if (!hash.includes("access_token=")) {
    state.usuario = lerSessaoSalva();
    return;
  }

  const fragmento = new URLSearchParams(hash.replace(/^#/, ""));
  const token = fragmento.get("access_token");
  history.replaceState(null, "", window.location.pathname + window.location.search);

  if (!token) {
    state.usuario = lerSessaoSalva();
    return;
  }

  try {
    const resp = await fetch("https://discord.com/api/users/@me", {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!resp.ok) {
      state.usuario = lerSessaoSalva();
      return;
    }
    const dados = await resp.json();
    state.usuario = {
      id: String(dados.id),
      username: dados.global_name || dados.username || "Usuário Discord"
    };
    localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(state.usuario));
  } catch {
    state.usuario = lerSessaoSalva();
  }
}

function atualizarInterfaceAuth() {
  if (state.usuario) {
    el.loginBtn.hidden = true;
    el.loginBtn.disabled = true;
    el.userSession.hidden = false;
    const tagDev = isDevLogado() ? " [DEV]" : "";
    el.userBadge.textContent = `${state.usuario.username}${tagDev}`;
  } else {
    el.loginBtn.hidden = false;
    el.loginBtn.disabled = state.redirecionandoLogin;
    if (!state.redirecionandoLogin) {
      el.loginBtn.textContent = "Entrar com Discord";
    }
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
        <button type="button" class="btn btn-secondary btn-sm" data-acao="destaque">
          ${item.destaque ? "Tirar Destaque" : "Destacar"}
        </button>
        <button type="button" class="btn btn-danger btn-sm" data-acao="excluir">
          Excluir
        </button>
      </div>
    `;

    const btnSenha = row.querySelector('[data-acao="senha"]');
    if (btnSenha) {
      btnSenha.addEventListener("click", () => {
        if (state.senhasReveladas.has(itemKey)) {
          state.senhasReveladas.delete(itemKey);
        } else {
          state.senhasReveladas.add(itemKey);
        }
        renderListaDev();
      });
    }

    row.querySelector('[data-acao="destaque"]').addEventListener("click", () => {
      state.produtos[idx].destaque = !state.produtos[idx].destaque;
      salvarEstoqueLocal();
      renderFiltros();
      renderProdutos();
      renderListaDev();
    });

    row.querySelector('[data-acao="excluir"]').addEventListener("click", () => {
      const itemApagado = state.produtos[idx];
      if (state.itemAberto && state.itemAberto.id === itemApagado?.id) {
        fecharModal();
      }
      state.senhasReveladas.delete(itemKey);
      state.produtos.splice(idx, 1);
      salvarEstoqueLocal();
      if (
        state.categoriaAtiva !== "Todos" &&
        !state.produtos.some((p) => p.categoria === state.categoriaAtiva)
      ) {
        state.categoriaAtiva = "Todos";
      }
      renderFiltros();
      renderProdutos();
      renderListaDev();
      mostrarAvisoDev(
        `"${itemApagado?.titulo || "Item"}" apagado do estoque para ninguém comprar.`,
        true
      );
    });

    el.devItemsList.appendChild(row);
  });
}

function montarLinkAtendimento(item) {
  const texto = `Olá! Vim pelo ${CONFIG.NOME_DA_LOJA} sobre o item: ${item.titulo}.`;
  if (CONFIG.CANAL_ATENDIMENTO === "discord") {
    return CONFIG.DISCORD_LINK;
  }
  const numeroLimpo = String(CONFIG.WHATSAPP_NUMERO || "").replace(/\D/g, "");
  return `https://wa.me/${numeroLimpo}?text=${encodeURIComponent(texto)}`;
}

async function avisarPagamentoParaDono(item) {
  el.notifyFeedback.hidden = false;

  if (!CONFIG.DISCORD_WEBHOOK_URL) {
    el.notifyFeedback.textContent =
      "Aviso automático ainda não configurado no app.js. Use o botão Atendimento para falar e liberar.";
    return;
  }

  const compradorInfo = state.usuario
    ? `${state.usuario.username} (ID: ${state.usuario.id})`
    : "Visitante não logado";

  const payload = {
    content: [
      `🔔 **Novo aviso de pagamento — ${CONFIG.NOME_DA_LOJA}**`,
      `**Item:** ${item.titulo}`,
      `**Categoria:** ${item.categoria || "Geral"}`,
      `**Quem avisou:** ${compradorInfo}`,
      `**Hora:** ${new Date().toLocaleString("pt-BR")}`
    ].join("\n")
  };

  try {
    const resp = await fetch(CONFIG.DISCORD_WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    if (!resp.ok) throw new Error("Falha ao enviar webhook");
    el.notifyFeedback.textContent =
      "Aviso enviado! Agora chame no Atendimento com o comprovante para liberar.";
  } catch {
    el.notifyFeedback.textContent =
      "Não foi possível enviar o aviso automático agora. Chame no Atendimento direto.";
  }
}

function configurarPixNoModal() {
  const chave = String(CONFIG.PIX_CHAVE || "").trim();
  const qrUrl = urlImagemSegura(CONFIG.PIX_QR_CODE_URL);

  if (!chave && !qrUrl) {
    el.pixBox.hidden = true;
    return;
  }

  el.pixBox.hidden = false;
  el.pixKeyText.textContent = chave || "QR Code disponível abaixo";
  el.copyPixBtn.hidden = !chave;

  if (qrUrl) {
    el.pixQrWrap.hidden = false;
    el.pixQrImg.src = qrUrl;
  } else {
    el.pixQrWrap.hidden = true;
    el.pixQrImg.removeAttribute("src");
  }
}

function renderFiltros() {
  const categorias = ["Todos", ...new Set(state.produtos.map((p) => p.categoria).filter(Boolean))];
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
  return state.produtos.filter((item) => {
    const bateCategoria =
      state.categoriaAtiva === "Todos" || item.categoria === state.categoriaAtiva;
    const termo = state.busca.trim().toLowerCase();
    const bateBusca =
      !termo ||
      String(item.titulo || "").toLowerCase().includes(termo) ||
      String(item.categoria || "").toLowerCase().includes(termo) ||
      String(item.descricao || "").toLowerCase().includes(termo);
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
    <div class="card-thumb">${criarThumb(item, Boolean(item.destaque))}</div>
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
  const destaques = lista.filter((item) => Boolean(item.destaque));

  el.catalogCount.textContent = `${lista.length} ${lista.length === 1 ? "item" : "itens"}`;

  if (destaques.length > 0) {
    el.highlightsSection.hidden = false;
    el.highlightsGrid.innerHTML = "";
    destaques.forEach((item) => el.highlightsGrid.appendChild(criarCard(item, true)));
  } else {
    el.highlightsSection.hidden = true;
    el.highlightsGrid.innerHTML = "";
  }

  el.grid.innerHTML = "";
  if (!lista.length) {
    el.grid.innerHTML = `<div class="empty-state">Nenhum item adicionado ainda.</div>`;
    return;
  }

  lista.forEach((item) => el.grid.appendChild(criarCard(item, false)));
}

function abrirModal(item) {
  state.itemAberto = item;
  el.notifyFeedback.hidden = true;
  el.notifyFeedback.textContent = "";

  el.modalMedia.innerHTML = criarThumb(item, false);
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
  const estoqueSalvo = lerEstoqueLocal();
  if (estoqueSalvo) {
    state.produtos = estoqueSalvo;
    renderFiltros();
    renderProdutos();
    if (isDevLogado()) renderListaDev();
    return;
  }

  try {
    const resp = await fetch("./produtos.json", { cache: "no-store" });
    if (!resp.ok) throw new Error("Falha ao carregar produtos.json");
    const dados = await resp.json();
    state.produtos = Array.isArray(dados) ? dados : [];
    renderFiltros();
    renderProdutos();
    if (isDevLogado()) renderListaDev();
  } catch {
    el.highlightsSection.hidden = true;
    el.catalogCount.textContent = "0 itens";
    el.grid.innerHTML = `<div class="empty-state">Nenhum item adicionado ainda.</div>`;
  }
}

el.copyPixBtn.addEventListener("click", async () => {
  if (!CONFIG.PIX_CHAVE) return;
  try {
    await navigator.clipboard.writeText(CONFIG.PIX_CHAVE);
    el.notifyFeedback.hidden = false;
    el.notifyFeedback.textContent = "Chave Pix copiada!";
  } catch {
    prompt("Copie a chave Pix:", CONFIG.PIX_CHAVE);
  }
});

el.notifyBtn.addEventListener("click", () => {
  if (!state.itemAberto) return;
  avisarPagamentoParaDono(state.itemAberto);
});

el.devAddForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!isDevLogado()) return;
  limparAvisoDev();

  const titulo = el.devTitulo.value.trim();
  const senha = el.devSenha.value.trim();
  const categoria = el.devCategoria.value.trim() || "Geral";
  const status = el.devStatus.value.trim() || "Disponível";
  const linkFoto = el.devImagem.value.trim();
  const arquivoFoto = el.devImagemArquivo.files && el.devImagemArquivo.files[0];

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
    const validacaoUrl = validarFotoUrl(linkFoto);
    if (!validacaoUrl.ok) {
      mostrarAvisoDev(validacaoUrl.erro);
      return;
    }
    imagemFinal = validacaoUrl.valor;
  }

  const novoItem = {
    id: `item-${Date.now()}`,
    titulo,
    senha,
    categoria,
    status,
    destaque: Boolean(el.devDestaque.checked),
    imagem: imagemFinal,
    descricao: el.devDescricao.value.trim()
  };

  state.produtos.push(novoItem);
  salvarEstoqueLocal();
  el.devAddForm.reset();
  el.devStatus.value = "Disponível";

  renderFiltros();
  renderProdutos();
  renderListaDev();
  mostrarAvisoDev("Conta adicionada ao estoque! Lembre de copiar o produtos.json e salvar no GitHub.", true);
});

el.copyJsonBtn.addEventListener("click", async () => {
  if (!isDevLogado()) return;
  const jsonFormatado = JSON.stringify(state.produtos, null, 2);
  try {
    await navigator.clipboard.writeText(jsonFormatado);
    alert("JSON copiado! Cole no seu produtos.json no GitHub.");
  } catch {
    prompt("Copie o JSON abaixo:", jsonFormatado);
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

async function iniciarApp() {
  aplicarIdentidade();
  await processarTokenDiscordDaUrl();
  atualizarInterfaceAuth();
  await carregarProdutos();
}

iniciarApp();
