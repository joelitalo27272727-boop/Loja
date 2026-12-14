// ================= CONFIGURAÇÃO (RENOMEIE AQUI) =================
const CONFIG = {
  NOME_DA_LOJA: "Nome da Loja",
  CANAL_ATENDIMENTO: "whatsapp", // "whatsapp" ou "discord"
  WHATSAPP_NUMERO: "5500000000000", // DDI + DDD + número (apenas dígitos)
  DISCORD_LINK: "https://discord.com/app", // Link do servidor ou perfil
  MOEDA_PREFIXO: "R$ "
};
// ===============================================================

const state = {
  produtos: [],
  categoriaAtiva: "Todos",
  busca: ""
};

const el = {
  storeName: document.getElementById("store-name"),
  footerStore: document.getElementById("footer-store"),
  searchInput: document.getElementById("search-input"),
  filters: document.getElementById("category-filters"),
  grid: document.getElementById("catalog-grid"),
  modal: document.getElementById("product-modal"),
  modalClose: document.getElementById("modal-close"),
  modalMedia: document.getElementById("modal-media"),
  modalCategory: document.getElementById("modal-category"),
  modalStatus: document.getElementById("modal-status"),
  modalTitle: document.getElementById("modal-title"),
  modalPrice: document.getElementById("modal-price"),
  modalDesc: document.getElementById("modal-description"),
  modalBuyBtn: document.getElementById("modal-buy-btn")
};

function aplicarIdentidade() {
  document.title = `${CONFIG.NOME_DA_LOJA} — Catálogo`;
  el.storeName.textContent = CONFIG.NOME_DA_LOJA;
  el.footerStore.textContent = CONFIG.NOME_DA_LOJA;
}

function formatarPreco(valor) {
  if (typeof valor === "number") {
    return `${CONFIG.MOEDA_PREFIXO}${valor.toFixed(2).replace(".", ",")}`;
  }
  return String(valor || "Consultar");
}

function montarLinkAtendimento(produto) {
  const texto = `Olá! Vim pela ${CONFIG.NOME_DA_LOJA} e tenho interesse no item: ${produto.titulo} (${formatarPreco(produto.preco)}).`;
  if (CONFIG.CANAL_ATENDIMENTO === "discord") {
    return CONFIG.DISCORD_LINK;
  }
  const numeroLimpo = CONFIG.WHATSAPP_NUMERO.replace(/\D/g, "");
  return `https://wa.me/${numeroLimpo}?text=${encodeURIComponent(texto)}`;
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

function criarThumb(item) {
  if (item.imagem) {
    return `<img src="${item.imagem}" alt="${item.titulo}" loading="lazy" />`;
  }
  return `<span>Sem imagem</span>`;
}

function renderProdutos() {
  const lista = filtrarProdutos();
  el.grid.innerHTML = "";

  if (!lista.length) {
    el.grid.innerHTML = `<div class="empty-state">Nenhum item encontrado com esse filtro ou busca.</div>`;
    return;
  }

  lista.forEach((item) => {
    const card = document.createElement("article");
    card.className = "card";
    card.innerHTML = `
      <div class="card-thumb">${criarThumb(item)}</div>
      <div class="card-content">
        <div class="card-top">
          <span class="badge">${item.categoria || "Geral"}</span>
          <span class="status-pill">${item.status || "Disponível"}</span>
        </div>
        <h3 class="card-title">${item.titulo}</h3>
        <p class="card-desc">${item.descricao || ""}</p>
        <div class="card-footer">
          <span class="price">${formatarPreco(item.preco)}</span>
          <button type="button" class="btn btn-secondary" data-id="${item.id}">Detalhes</button>
        </div>
      </div>
    `;

    card.querySelector("button").addEventListener("click", () => abrirModal(item));
    el.grid.appendChild(card);
  });
}

function abrirModal(item) {
  el.modalMedia.innerHTML = criarThumb(item);
  el.modalCategory.textContent = item.categoria || "Geral";
  el.modalStatus.textContent = item.status || "Disponível";
  el.modalTitle.textContent = item.titulo;
  el.modalPrice.textContent = formatarPreco(item.preco);
  el.modalDesc.textContent = item.descricao || "Sem descrição adicional.";
  el.modalBuyBtn.href = montarLinkAtendimento(item);
  el.modal.hidden = false;
}

function fecharModal() {
  el.modal.hidden = true;
}

async function carregarProdutos() {
  try {
    const resp = await fetch("./produtos.json", { cache: "no-store" });
    if (!resp.ok) throw new Error("Falha ao carregar produtos.json");
    const dados = await resp.json();
    state.produtos = Array.isArray(dados) ? dados : [];
    renderFiltros();
    renderProdutos();
  } catch (err) {
    el.grid.innerHTML = `<div class="empty-state">Não foi possível carregar o catálogo (produtos.json).</div>`;
  }
}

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

aplicarIdentidade();
carregarProdutos();
