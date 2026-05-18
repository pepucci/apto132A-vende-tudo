import './style.css';

const state = {
  items: [],
  categories: [],
  config: null,
  filters: {
    category: 'all',
    status: 'all',
  },
  selectedIds: new Set(),
  drawerOpen: false,
};

const basePath = import.meta.env.BASE_URL;

const elements = {
  siteTitle: document.querySelector('#site-title'),
  siteSubtitle: document.querySelector('#site-subtitle'),
  heroHighlight: document.querySelector('#hero-highlight'),
  heroCount: document.querySelector('#hero-count'),
  heroWhatsapp: document.querySelector('#hero-whatsapp'),
  resultsSummary: document.querySelector('#results-summary'),
  categoryFilters: document.querySelector('#category-filters'),
  statusFilters: document.querySelector('#status-filters'),
  catalog: document.querySelector('#catalog'),
  interestToggle: document.querySelector('#interest-toggle'),
  interestCount: document.querySelector('#interest-count'),
  interestPanel: document.querySelector('#interest-panel'),
  interestItems: document.querySelector('#interest-items'),
  interestClose: document.querySelector('#interest-close'),
  drawerBackdrop: document.querySelector('#drawer-backdrop'),
  whatsappSend: document.querySelector('#whatsapp-send'),
};

const statusMap = {
  available: 'Disponível',
  reserved: 'Reservado',
  sold: 'Vendido',
};

function assetUrl(relativePath) {
  return `${basePath}${String(relativePath).replace(/^\/+/, '')}`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

async function loadJson(relativePath) {
  const response = await fetch(assetUrl(relativePath));
  if (!response.ok) {
    throw new Error(`Falha ao carregar ${relativePath}`);
  }
  return response.json();
}

function applySeo(config) {
  document.title = config.siteTitle;

  const description = document.querySelector('meta[name="description"]');
  if (description) {
    description.setAttribute('content', config.seoDescription || config.siteSubtitle);
  }

  const ogTitle = document.querySelector('meta[property="og:title"]');
  if (ogTitle) {
    ogTitle.setAttribute('content', config.siteTitle);
  }

  const ogDescription = document.querySelector('meta[property="og:description"]');
  if (ogDescription) {
    ogDescription.setAttribute('content', config.seoDescription || config.siteSubtitle);
  }

  const ogImage = document.querySelector('meta[property="og:image"]');
  if (ogImage && config.seoImage) {
    ogImage.setAttribute('content', assetUrl(config.seoImage));
  }
}

function getFilteredItems() {
  return state.items.filter((item) => {
    const categoryMatch = state.filters.category === 'all' || item.category === state.filters.category;
    const statusMatch = state.filters.status === 'all' || item.status === state.filters.status;
    return categoryMatch && statusMatch;
  });
}

function createChip({ label, value, active, group }) {
  return `
    <button
      class="filter-chip ${active ? 'is-active' : ''}"
      type="button"
      data-filter-group="${group}"
      data-filter-value="${escapeHtml(value)}"
      aria-pressed="${active}"
    >
      ${escapeHtml(label)}
    </button>
  `;
}

function renderFilters() {
  const categoryChips = [
    createChip({ label: 'Todas', value: 'all', active: state.filters.category === 'all', group: 'category' }),
    ...state.categories.map((category) =>
      createChip({
        label: category,
        value: category,
        active: state.filters.category === category,
        group: 'category',
      }),
    ),
  ];

  const statusChips = [
    createChip({ label: 'Todos', value: 'all', active: state.filters.status === 'all', group: 'status' }),
    ...Object.entries(statusMap).map(([value, label]) =>
      createChip({
        label,
        value,
        active: state.filters.status === value,
        group: 'status',
      }),
    ),
  ];

  elements.categoryFilters.innerHTML = categoryChips.join('');
  elements.statusFilters.innerHTML = statusChips.join('');
}

function createCarousel(item) {
  const slides = item.images
    .map(
      (image, index) => `
        <div class="carousel__slide">
          <picture>
            <source srcset="${assetUrl(image.thumbnailWebp)}" type="image/webp" />
            <img
              src="${assetUrl(image.thumbnail)}"
              alt="${escapeHtml(item.title)}${item.images.length > 1 ? ` - foto ${index + 1}` : ''}"
              loading="lazy"
              decoding="async"
              width="640"
              height="480"
            />
          </picture>
        </div>
      `,
    )
    .join('');

  const dots = item.images
    .map(
      (_, index) => `
        <button
          class="carousel__dot ${index === 0 ? 'is-active' : ''}"
          type="button"
          aria-label="Ir para a foto ${index + 1} de ${escapeHtml(item.title)}"
          data-carousel-dot="${index}"
        ></button>
      `,
    )
    .join('');

  return `
    <div class="carousel" data-carousel>
      <div class="carousel__viewport" data-carousel-viewport>
        ${slides}
      </div>
      ${item.images.length > 1 ? `<button class="carousel__control carousel__control--prev" type="button" aria-label="Foto anterior">‹</button>` : ''}
      ${item.images.length > 1 ? `<button class="carousel__control carousel__control--next" type="button" aria-label="Próxima foto">›</button>` : ''}
      ${item.images.length > 1 ? `<div class="carousel__dots">${dots}</div>` : ''}
    </div>
  `;
}

function createCard(item) {
  const selected = state.selectedIds.has(item.id);
  const disabledClass = item.status === 'sold' ? 'is-disabled' : '';
  const promoMarkup = item.hasDiscount
    ? `<span class="promo-pill" aria-label="Desconto de ${escapeHtml(item.discountLabel)}">${escapeHtml(item.discountLabel)}</span>`
    : '';
  const highlightMarkup = item.highlightLabel
    ? `<span class="highlight-pill">${escapeHtml(item.highlightLabel)}</span>`
    : '';
  const badgeMarkup = item.status === 'available'
    ? '<span class="status-pill status-pill--available">Disponível</span>'
    : `<span class="status-pill status-pill--${item.status}">${escapeHtml(item.statusLabel)}</span>`;
  const overlayMarkup = item.status === 'available'
    ? ''
    : `<div class="item-card__overlay item-card__overlay--${item.status}">${escapeHtml(item.statusLabel)}</div>`;

  return `
    <article class="item-card ${disabledClass}" aria-labelledby="title-${escapeHtml(item.id)}">
      <div class="item-card__media">
        ${createCarousel(item)}
        ${overlayMarkup}
      </div>
      <div class="item-card__body">
        <div class="item-card__header">
          <div>
            <p class="item-card__category">${escapeHtml(item.category)}</p>
            <h3 id="title-${escapeHtml(item.id)}">${escapeHtml(item.title)}</h3>
          </div>
          ${badgeMarkup}
        </div>
        ${(item.hasDiscount || item.highlightLabel) ? `<div class="item-card__promo-row">${promoMarkup}${highlightMarkup}${item.hasDiscount ? '<span class="promo-copy">desconto aplicado</span>' : ''}</div>` : ''}
        <p class="item-card__description">${escapeHtml(item.description)}</p>
        <dl class="item-card__meta">
          <div>
            <dt>Preço</dt>
            <dd class="item-card__price-block">
              ${item.hasDiscount ? `<span class="item-card__price-old">${escapeHtml(item.formattedOriginalPrice)}</span>` : ''}
              <span class="item-card__price-current">${escapeHtml(item.formattedPrice)}</span>
            </dd>
          </div>
          <div>
            <dt>Medidas</dt>
            <dd>${escapeHtml(item.dimensions)}</dd>
          </div>
        </dl>
        <button
          class="item-card__action ${selected ? 'is-selected' : ''}"
          type="button"
          data-select-item="${escapeHtml(item.id)}"
          ${item.isSelectable ? '' : 'disabled'}
          aria-pressed="${selected}"
        >
          ${item.isSelectable ? (selected ? 'Remover da lista' : 'Adicionar à lista') : 'Item vendido'}
        </button>
      </div>
    </article>
  `;
}

function renderCatalog() {
  const filteredItems = getFilteredItems();

  elements.heroCount.textContent = `${state.items.length} ${state.items.length === 1 ? 'item' : 'itens'} no catálogo`;
  elements.resultsSummary.textContent = filteredItems.length
    ? `${filteredItems.length} ${filteredItems.length === 1 ? 'item encontrado' : 'itens encontrados'}`
    : 'Nenhum item encontrado com esses filtros';

  if (state.items.length === 0) {
    elements.catalog.innerHTML = `
      <div class="empty-state">
        <h3>Seu catálogo ainda está vazio</h3>
        <p>Adicione itens em <code>data/items.csv</code> e imagens em <code>images/</code>.</p>
      </div>
    `;
    return;
  }

  if (filteredItems.length === 0) {
    elements.catalog.innerHTML = `
      <div class="empty-state">
        <h3>Nenhum item combina com esse filtro</h3>
        <p>Troque a categoria ou o status para ver mais itens disponíveis.</p>
      </div>
    `;
    return;
  }

  elements.catalog.innerHTML = filteredItems.map(createCard).join('');
  bindCarousels();
}

function getSelectedItems() {
  return state.items.filter((item) => state.selectedIds.has(item.id));
}

function buildWhatsAppLink(selectedItems) {
  const intro = state.config.whatsappMessageIntro || 'Olá! Tenho interesse nestes itens:';
  const outro = state.config.whatsappMessageOutro || 'Ainda estão disponíveis?';
  const lines = selectedItems.map((item) => `- ${item.title} — ${item.formattedPrice}`);
  const text = `${intro}\n${lines.join('\n')}\n\n${outro}`;
  return `https://wa.me/${state.config.whatsappNumber}?text=${encodeURIComponent(text)}`;
}

function renderSelection() {
  const selectedItems = getSelectedItems();
  const count = selectedItems.length;

  elements.interestCount.textContent = String(count);
  elements.interestToggle.classList.toggle('has-items', count > 0);
  elements.interestToggle.setAttribute('aria-expanded', String(state.drawerOpen));
  elements.heroWhatsapp.textContent = count > 0 ? `Lista pronta (${count})` : 'Montar lista';

  if (count === 0) {
    elements.interestItems.innerHTML = `
      <div class="empty-state empty-state--compact">
        <h3>Nada selecionado ainda</h3>
        <p>Use os botões dos cards para montar uma mensagem única no WhatsApp.</p>
      </div>
    `;
    elements.whatsappSend.classList.add('is-disabled');
    elements.whatsappSend.href = 'https://wa.me/';
    elements.whatsappSend.setAttribute('aria-disabled', 'true');
    return;
  }

  elements.interestItems.innerHTML = selectedItems
    .map(
      (item) => `
        <article class="interest-item">
          <div>
            <p class="interest-item__title">${escapeHtml(item.title)}</p>
            <p class="interest-item__meta">${escapeHtml(item.formattedPrice)} · ${escapeHtml(item.statusLabel)}</p>
          </div>
          <button class="interest-item__remove" type="button" data-remove-item="${escapeHtml(item.id)}">
            Remover
          </button>
        </article>
      `,
    )
    .join('');

  elements.whatsappSend.classList.remove('is-disabled');
  elements.whatsappSend.href = buildWhatsAppLink(selectedItems);
  elements.whatsappSend.removeAttribute('aria-disabled');
}

function setDrawerState(open) {
  state.drawerOpen = open;
  elements.interestPanel.classList.toggle('is-open', open);
  elements.interestPanel.setAttribute('aria-hidden', String(!open));
  elements.interestToggle.setAttribute('aria-expanded', String(open));
  elements.drawerBackdrop.hidden = !open;
}

function toggleSelection(itemId) {
  const item = state.items.find((entry) => entry.id === itemId);
  if (!item || !item.isSelectable) {
    return;
  }

  if (state.selectedIds.has(itemId)) {
    state.selectedIds.delete(itemId);
  } else {
    state.selectedIds.add(itemId);
  }

  renderCatalog();
  renderSelection();
}

function bindCarousels() {
  document.querySelectorAll('[data-carousel]').forEach((carousel) => {
    const viewport = carousel.querySelector('[data-carousel-viewport]');
    const dots = Array.from(carousel.querySelectorAll('[data-carousel-dot]'));
    const previousButton = carousel.querySelector('.carousel__control--prev');
    const nextButton = carousel.querySelector('.carousel__control--next');

    if (!viewport) {
      return;
    }

    const syncDots = () => {
      if (dots.length === 0) {
        return;
      }
      const width = viewport.clientWidth || 1;
      const index = Math.round(viewport.scrollLeft / width);
      dots.forEach((dot, dotIndex) => {
        dot.classList.toggle('is-active', dotIndex === index);
      });
    };

    previousButton?.addEventListener('click', () => {
      viewport.scrollBy({ left: -viewport.clientWidth, behavior: 'smooth' });
    });

    nextButton?.addEventListener('click', () => {
      viewport.scrollBy({ left: viewport.clientWidth, behavior: 'smooth' });
    });

    dots.forEach((dot) => {
      dot.addEventListener('click', () => {
        const index = Number(dot.dataset.carouselDot || 0);
        viewport.scrollTo({ left: viewport.clientWidth * index, behavior: 'smooth' });
      });
    });

    viewport.addEventListener('scroll', syncDots, { passive: true });
    syncDots();
  });
}

function bindGlobalEvents() {
  document.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) {
      return;
    }

    const filterButton = target.closest('[data-filter-group]');
    if (filterButton instanceof HTMLElement) {
      const group = filterButton.dataset.filterGroup;
      const value = filterButton.dataset.filterValue;
      if (group && value) {
        state.filters[group] = value;
        renderFilters();
        renderCatalog();
      }
      return;
    }

    const selectButton = target.closest('[data-select-item]');
    if (selectButton instanceof HTMLElement) {
      toggleSelection(selectButton.dataset.selectItem || '');
      return;
    }

    const removeButton = target.closest('[data-remove-item]');
    if (removeButton instanceof HTMLElement) {
      const itemId = removeButton.dataset.removeItem || '';
      state.selectedIds.delete(itemId);
      renderCatalog();
      renderSelection();
      return;
    }
  });

  elements.interestToggle.addEventListener('click', () => {
    setDrawerState(!state.drawerOpen);
  });

  elements.interestClose.addEventListener('click', () => {
    setDrawerState(false);
  });

  elements.drawerBackdrop.addEventListener('click', () => {
    setDrawerState(false);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && state.drawerOpen) {
      setDrawerState(false);
    }
  });

  elements.heroWhatsapp.addEventListener('click', (event) => {
    event.preventDefault();
    setDrawerState(true);
  });
}

async function init() {
  bindGlobalEvents();

  try {
    const [catalogData, config] = await Promise.all([
      loadJson('data/items.json'),
      loadJson('data/config.json'),
    ]);

    state.items = catalogData.items;
    state.categories = catalogData.categories;
    state.config = config;

    elements.siteTitle.textContent = config.siteTitle;
    elements.siteSubtitle.textContent = config.siteSubtitle;
    elements.heroHighlight.textContent = config.heroHighlight;
    applySeo(config);
    renderFilters();
    renderCatalog();
    renderSelection();
  } catch (error) {
    elements.catalog.innerHTML = `
      <div class="empty-state">
        <h3>Não foi possível carregar o catálogo</h3>
        <p>${escapeHtml(error.message)}</p>
      </div>
    `;
    elements.resultsSummary.textContent = 'Falha ao carregar os dados';
  }
}

init();
