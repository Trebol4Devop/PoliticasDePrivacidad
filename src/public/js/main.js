// Estado global de la aplicación
let allPolicies = [];
let currentFilter = 'all';
let searchQuery = '';
let policyBasePath = './policy';

async function detectPolicyBasePath() {
    if (window.location.protocol === 'file:' || window.location.pathname.endsWith('.html')) {
        policyBasePath = './policy.html';
        return;
    }

    try {
        const res = await fetch('./policy', { method: 'HEAD' });
        const contentType = (res.headers.get('content-type') || '').toLowerCase();
        policyBasePath = res.ok && contentType.includes('text/html') ? './policy' : './policy.html';
    } catch {
        policyBasePath = './policy.html';
    }
}

function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function normalizeText(value) {
    return String(value ?? '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();
}

// Transiciones suaves de página (incluye restauración desde bfcache)
function enablePageTransition() {
    const showBody = () => {
        document.body.classList.remove('is-transitioning');
        document.body.classList.add('is-visible');
    };

    requestAnimationFrame(showBody);
    window.addEventListener('pageshow', showBody);
}

function setupPolicyNavigationTransition() {
    document.addEventListener('click', (event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
            return;
        }

        const link = event.target.closest('a.policy-link');
        if (!link || link.getAttribute('target') === '_blank') return;

        const targetUrl = link.getAttribute('href');
        if (!targetUrl || targetUrl === '#' || targetUrl.startsWith('javascript:')) return;

        event.preventDefault();
        document.body.classList.remove('is-visible');
        document.body.classList.add('is-transitioning');
        setTimeout(() => {
            window.location.href = targetUrl;
        }, 200);
    });
}

// Recursos y metadatos de plataforma e idioma
function getAppVisuals(policyId) {
    const id = String(policyId || '').toLowerCase();
    if (id.includes('pemtree')) {
        return {
            logo: './assets/Logo%20Tr%C3%A9bol%20Asociados_sinFondo.png',
            alt: 'PEMTREE',
            logoClass: 'card-logo--trebol'
        };
    }
    if (id.includes('googleplay') || id.includes('microsoftstore') || id.includes('samnu') || id.includes('sanmu')) {
        return {
            logo: './assets/Logo%20SANMU%20-%2071x71.png',
            alt: 'SAMNU',
            logoClass: 'card-logo--samnu'
        };
    }
    return {
        logo: './assets/Logo%20Tr%C3%A9bol%20Asociados_sinFondo.png',
        alt: 'Trébol Asociados',
        logoClass: 'card-logo--trebol'
    };
}

function formatPlatform(policyId, policyName) {
    const id = String(policyId || '').toLowerCase();
    const name = String(policyName || '').toLowerCase();

    if (id.includes('pemtree') || name.includes('pemtree') || id.includes('web')) {
        return '<span class="meta-platform">Web App</span>';
    }
    if (id.includes('googleplay') || name.includes('google play')) {
        return '<span class="meta-platform">Google Play</span>';
    }
    if (id.includes('microsoftstore') || name.includes('microsoft store')) {
        return '<span class="meta-platform">Microsoft Store</span>';
    }
    return '<span class="meta-platform">Universal</span>';
}

function formatLanguage(policyId, policyName) {
    const id = String(policyId || '').toLowerCase();
    const name = String(policyName || '').toLowerCase();

    if (id.includes('_es_') || name.includes('español')) {
        return '<span class="meta-lang">Español</span>';
    }
    if (id.includes('_en_') || name.includes('english')) {
        return '<span class="meta-lang">English</span>';
    }
    return '<span class="meta-lang">General</span>';
}

function formatPolicyTitle(policy) {
    const raw = String(policy?.name ?? '').trim();
    const cleaned = raw
        .replace(/^(Política de Privacidad|Privacy Policy)\s*[-—–]\s*/i, '')
        .replace(/\s*[-—–]\s*(Español|English)\s*$/i, '')
        .replace(/\s*\((Web App|Google Play|Microsoft Store)\)\s*/i, '')
        .trim();
    return cleaned || raw;
}

function getSearchKeywords(policy) {
    const id = (policy.id || '').toLowerCase();
    const keywords = [policy.name || '', policy.id || ''];

    if (id.includes('pemtree') || id.includes('web')) {
        keywords.push('web app', 'webapp', 'netlify', 'pemtree');
    }
    if (id.includes('googleplay')) {
        keywords.push('google play', 'googleplay', 'android', 'samnu', 'sanmu');
    }
    if (id.includes('microsoftstore')) {
        keywords.push('microsoft store', 'microsoftstore', 'windows', 'samnu', 'sanmu');
    }
    if (id.includes('_es_')) {
        keywords.push('español', 'spanish', 'es');
    }
    if (id.includes('_en_')) {
        keywords.push('english', 'ingles', 'en');
    }

    return normalizeText(keywords.join(' '));
}

// Cargar políticas desde policies.json
async function loadPolicies() {
    const container = document.getElementById('policies-container');
    try {
        const [, response] = await Promise.all([
            detectPolicyBasePath(),
            fetch('./policies.json')
        ]);
        if (!response.ok) throw new Error('No se pudo acceder al archivo de políticas');

        const data = await response.json();
        allPolicies = Array.isArray(data.policies) ? data.policies : [];

        // Actualizar fecha de última actualización
        if (data.generatedAt) {
            const dateObj = new Date(data.generatedAt);
            if (!Number.isNaN(dateObj.getTime())) {
                const dateFormatted = dateObj.toLocaleDateString('es-ES', {
                    day: '2-digit',
                    month: 'long',
                    year: 'numeric'
                });
                const updateEl = document.getElementById('last-update');
                if (updateEl) updateEl.textContent = dateFormatted;
            }
        }

        renderPolicies();
    } catch (error) {
        if (container) {
            container.innerHTML = `
                <div class="state-box">
                    <div style="margin-bottom: 12px;"><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#A80000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg></div>
                    <h3 style="color: #A80000; margin-bottom: 8px;">No se pudieron cargar las políticas</h3>
                    <p style="color: var(--text-secondary);">${escapeHtml(error.message)}</p>
                </div>
            `;
        }
    }
}

// Filtrado y renderizado minimalista
function renderPolicies() {
    const container = document.getElementById('policies-container');
    const countEl = document.getElementById('policy-count');
    if (!container) return;

    const normalizedQuery = normalizeText(searchQuery.trim());

    // Filtrar por categoría y búsqueda
    const filtered = allPolicies.filter(policy => {
        const id = (policy.id || '').toLowerCase();
        let matchesFilter = true;

        if (currentFilter === 'webapp' || currentFilter === 'web' || currentFilter === 'pemtree') {
            matchesFilter = id.includes('pemtree') || id.includes('web');
        } else if (currentFilter === 'googleplay') {
            matchesFilter = id.includes('googleplay');
        } else if (currentFilter === 'microsoftstore') {
            matchesFilter = id.includes('microsoftstore');
        } else if (currentFilter === 'es') {
            matchesFilter = id.includes('_es_');
        } else if (currentFilter === 'en') {
            matchesFilter = id.includes('_en_');
        }

        let matchesSearch = true;
        if (normalizedQuery !== '') {
            matchesSearch = getSearchKeywords(policy).includes(normalizedQuery);
        }

        return matchesFilter && matchesSearch;
    });

    if (countEl) countEl.textContent = filtered.length;

    if (filtered.length === 0) {
        container.innerHTML = `
            <div class="state-box">
                <h3 style="color: var(--text-primary); margin-bottom: 12px;">Sin resultados</h3>
                <button type="button" id="reset-filters-btn" class="btn-secondary">
                    Restablecer
                </button>
            </div>
        `;
        const resetBtn = document.getElementById('reset-filters-btn');
        if (resetBtn) {
            resetBtn.addEventListener('click', resetFilters);
        }
        return;
    }

    container.innerHTML = '';

    filtered.forEach((policy, index) => {
        const id = policy.id || '';
        const name = policy.name || '';
        const visuals = getAppVisuals(id);
        const platformHtml = formatPlatform(id, name);
        const langHtml = formatLanguage(id, name);

        const card = document.createElement('article');
        card.className = 'policy-card';
        card.style.animationDelay = `${index * 0.05}s`;
        card.innerHTML = `
            <div>
                <div class="card-header-row">
                    <img src="${visuals.logo}" alt="${escapeHtml(visuals.alt)}" class="card-logo ${visuals.logoClass}">
                    <h3 class="card-title">${escapeHtml(formatPolicyTitle(policy))}</h3>
                </div>
                <div class="card-meta">
                    ${platformHtml}
                    <span class="meta-sep" aria-hidden="true">&middot;</span>
                    ${langHtml}
                </div>
            </div>

            <div class="card-actions">
                <a href="${policyBasePath}?id=${encodeURIComponent(id)}" class="policy-link card-action-link">
                    <span>Leer política</span>
                    <span class="action-arrow" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="12" x2="20" y2="12"></line><polyline points="13 5 20 12 13 19"></polyline></svg></span>
                </a>
            </div>
        `;
        container.appendChild(card);
    });
}

// Controladores para filtros y búsqueda
function updateClearSearchVisibility() {
    const searchInput = document.getElementById('search-input');
    const clearBtn = document.getElementById('clear-search-btn');
    if (clearBtn && searchInput) {
        clearBtn.hidden = searchInput.value.trim().length === 0;
    }
}

function setupToolbarListeners() {
    const searchInput = document.getElementById('search-input');
    const clearBtn = document.getElementById('clear-search-btn');

    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            searchQuery = e.target.value;
            updateClearSearchVisibility();
            renderPolicies();
        });
    }

    if (clearBtn && searchInput) {
        clearBtn.addEventListener('click', () => {
            searchQuery = '';
            searchInput.value = '';
            updateClearSearchVisibility();
            renderPolicies();
            searchInput.focus();
        });
    }

    const filterBtns = document.querySelectorAll('.filter-btn');
    filterBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            filterBtns.forEach(b => {
                b.classList.remove('active');
                b.setAttribute('aria-pressed', 'false');
            });
            btn.classList.add('active');
            btn.setAttribute('aria-pressed', 'true');
            currentFilter = btn.getAttribute('data-filter') || 'all';
            renderPolicies();
        });
    });
}

function resetFilters() {
    searchQuery = '';
    currentFilter = 'all';
    const searchInput = document.getElementById('search-input');
    if (searchInput) searchInput.value = '';
    updateClearSearchVisibility();

    document.querySelectorAll('.filter-btn').forEach(b => {
        const isAll = b.getAttribute('data-filter') === 'all';
        b.classList.toggle('active', isAll);
        b.setAttribute('aria-pressed', String(isAll));
    });
    renderPolicies();
}

// Efecto de elevación en navegación al hacer scroll
function setupScrollElevation() {
    const navbar = document.querySelector('.navbar');
    if (!navbar) return;
    window.addEventListener('scroll', () => {
        if (window.scrollY > 10) {
            navbar.classList.add('scrolled');
        } else {
            navbar.classList.remove('scrolled');
        }
    }, { passive: true });
}

// Inicialización
document.addEventListener('DOMContentLoaded', () => {
    setupToolbarListeners();
    loadPolicies();
    setupPolicyNavigationTransition();
    enablePageTransition();
    setupScrollElevation();
});
