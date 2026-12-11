const SUPPORT_EMAIL = 'trebol4devop@proton.me';
const POLICY_ID_PATTERN = /^[a-zA-Z0-9_-]+$/;

function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function unescapeHtml(value) {
    return String(value ?? '')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'");
}

function sanitizeUrl(rawUrl) {
    const trimmed = String(rawUrl ?? '').trim();
    if (!trimmed || /[\u0000-\u0020]/.test(trimmed)) {
        return null;
    }

    if (trimmed.startsWith('#') || (trimmed.startsWith('/') && !trimmed.startsWith('//')) || trimmed.startsWith('./')) {
        return trimmed;
    }

    try {
        const parsed = new URL(trimmed);
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'mailto:') {
            return trimmed;
        }
    } catch {
        return null;
    }

    return null;
}

function copyToClipboard(text) {
    if (navigator.clipboard && window.isSecureContext) {
        return navigator.clipboard.writeText(text);
    }

    return new Promise((resolve, reject) => {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        textarea.style.pointerEvents = 'none';
        document.body.appendChild(textarea);
        textarea.select();

        try {
            const ok = document.execCommand('copy');
            document.body.removeChild(textarea);
            if (ok) resolve();
            else reject(new Error('No se pudo copiar al portapapeles'));
        } catch (err) {
            document.body.removeChild(textarea);
            reject(err);
        }
    });
}

let toastTimer = null;
function showToast(message) {
    const toast = document.getElementById('toast');
    if (!toast) return;

    toast.textContent = message;
    toast.classList.add('visible');
    toast.setAttribute('aria-hidden', 'false');

    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
        toast.classList.remove('visible');
        toast.setAttribute('aria-hidden', 'true');
    }, 2400);
}

// Transición de página y navegación (incluye restauración desde bfcache)
function enablePageTransition() {
    const showBody = () => {
        document.body.classList.remove('is-transitioning');
        document.body.classList.add('is-visible');
    };

    requestAnimationFrame(showBody);
    window.addEventListener('pageshow', showBody);
}

function setupBackLinkTransition() {
    const backLinks = document.querySelectorAll('.back-nav-link');
    backLinks.forEach(link => {
        link.addEventListener('click', (event) => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
                return;
            }
            event.preventDefault();
            const targetUrl = link.getAttribute('href') || './index.html';
            document.body.classList.remove('is-visible');
            document.body.classList.add('is-transitioning');
            setTimeout(() => {
                window.location.href = targetUrl;
            }, 200);
        });
    });
}

// Botones de utilidad (Copiar Enlace e Imprimir)
function initReaderTools() {
    const copyBtn = document.getElementById('copy-link-btn');
    if (copyBtn) {
        const origHtml = copyBtn.innerHTML;
        let copyTimer = null;

        copyBtn.addEventListener('click', () => {
            copyToClipboard(window.location.href).then(() => {
                if (copyTimer) clearTimeout(copyTimer);
                copyBtn.innerHTML = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>';
                copyBtn.style.color = 'var(--accent-blue)';
                showToast('Enlace copiado al portapapeles');
                copyTimer = setTimeout(() => {
                    copyBtn.innerHTML = origHtml;
                    copyBtn.style.color = '';
                }, 2000);
            }).catch(err => alert('No se pudo copiar el enlace: ' + err.message));
        });
    }

    const printBtn = document.getElementById('print-btn');
    if (printBtn) {
        printBtn.addEventListener('click', () => {
            window.print();
        });
    }
}

// Formateo seguro de texto en línea (código, enlaces, negrita, cursiva)
function formatInlineMarkdown(text) {
    if (!text) return '';

    const codeSpans = [];
    const linkTags = [];

    // 1. Proteger código en línea y escapar su contenido (<pensumKey>, etc.)
    let s = String(text).replace(/`([^`]+)`/g, (_, code) => {
        const idx = codeSpans.length;
        codeSpans.push(`<code>${escapeHtml(code)}</code>`);
        return `\u0000CODE${idx}\u0000`;
    });

    // 2. Escapar HTML del texto restante
    s = escapeHtml(s);

    // 3. Enlaces Markdown [texto](url) con validación de esquema
    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, escapedUrl) => {
        const rawUrl = unescapeHtml(escapedUrl);
        const safeUrl = sanitizeUrl(rawUrl);
        if (!safeUrl) return label;

        const idx = linkTags.length;
        const isExternal = /^https?:\/\//i.test(safeUrl);
        const attrs = isExternal
            ? `href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer"`
            : `href="${escapeHtml(safeUrl)}"`;
        const suffix = isExternal ? ' ↗' : '';

        linkTags.push(`<a ${attrs}>`);
        return `\u0000LINKOPEN${idx}\u0000${label}${suffix}\u0000LINKCLOSE\u0000`;
    });

    // 4. Negrita y cursiva
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1<em>$2</em>');

    // 5. Restaurar enlaces y spans de código
    s = s.replace(/\u0000LINKOPEN(\d+)\u0000/g, (_, idx) => linkTags[Number(idx)] || '');
    s = s.replace(/\u0000LINKCLOSE\u0000/g, '</a>');
    s = s.replace(/\u0000CODE(\d+)\u0000/g, (_, idx) => codeSpans[Number(idx)] || '');

    return s;
}

function stripRedundantLeadMetadata(md) {
    const lines = String(md ?? '').split(/\r?\n/);
    const result = [];
    let inLead = true;
    let lastUpdatedDate = null;

    for (const line of lines) {
        const trimmed = line.trim();
        if (inLead && trimmed.startsWith('## ')) {
            inLead = false;
        }

        if (inLead) {
            if (/^\*\*(App|Plataforma|Platform):\*\*/i.test(trimmed)) {
                continue;
            }
            const updatedMatch = trimmed.match(/^\*\*(?:Última actualización|Last updated):\*\*\s*(.+)$/i);
            if (updatedMatch) {
                lastUpdatedDate = updatedMatch[1].trim();
            }
            const effectiveMatch = trimmed.match(/^\*\*(?:Fecha de vigencia|Effective date):\*\*\s*(.+)$/i);
            if (effectiveMatch && lastUpdatedDate && effectiveMatch[1].trim() === lastUpdatedDate) {
                continue;
            }
        }

        result.push(line);
    }

    return result.join('\n');
}

// Convertidor de Markdown a HTML con soporte de tablas, listas anidadas, bloques de código, párrafos multilínea y TOC
function markdownToHtmlWithIds(md, options = {}) {
    const omitFirstH1 = Boolean(options.omitFirstH1);
    const lines = String(md ?? '').split(/\r?\n/);
    const html = [];

    let headingCount = 0;
    let firstH1 = null;
    let omittedFirstH1 = false;

    let inCodeBlock = false;
    let codeBlockLines = [];
    let inTable = false;
    let tableRows = [];
    let inBlockquote = false;
    let blockquoteLines = [];
    let paragraphLines = [];
    const listStack = []; // { type: 'ul'|'ol', indent: number, liOpen: boolean }

    function flushParagraph() {
        if (paragraphLines.length === 0) return;

        let pHtml = '';
        for (let i = 0; i < paragraphLines.length; i++) {
            const { text, hardBreak } = paragraphLines[i];
            pHtml += formatInlineMarkdown(text);
            if (i < paragraphLines.length - 1) {
                pHtml += hardBreak ? '<br>' : ' ';
            }
        }
        html.push(`<p>${pHtml}</p>`);
        paragraphLines = [];
    }

    function flushBlockquote() {
        if (!inBlockquote) return;
        html.push(`<blockquote>${blockquoteLines.join('<br>')}</blockquote>`);
        blockquoteLines = [];
        inBlockquote = false;
    }

    function closeTopList() {
        const top = listStack.pop();
        if (!top) return;
        if (top.liOpen) {
            html.push('</li>');
        }
        html.push(`</${top.type}>`);
    }

    function flushLists() {
        while (listStack.length > 0) {
            closeTopList();
        }
    }

    function pushListItem(listType, indent, content) {
        while (listStack.length > 0 && indent < listStack[listStack.length - 1].indent) {
            closeTopList();
        }

        let top = listStack[listStack.length - 1];
        if (top && indent === top.indent && top.type !== listType) {
            closeTopList();
            top = listStack[listStack.length - 1];
        }

        if (!top || indent > top.indent) {
            listStack.push({ type: listType, indent, liOpen: false });
            html.push(`<${listType}>`);
            top = listStack[listStack.length - 1];
        }

        if (top.liOpen) {
            html.push('</li>');
        }

        html.push(`<li>${formatInlineMarkdown(content)}`);
        top.liOpen = true;
    }

    function flushTable() {
        if (!inTable) return;
        if (tableRows.length > 0) {
            let tableHtml = '<div class="table-container"><table>';
            const headerRow = tableRows[0];
            let startBody = 1;
            if (tableRows.length > 1 && /^\|?[\s\-:]+\|[\s\-:|]+$/.test(tableRows[1].trim())) {
                startBody = 2;
            }

            const ths = headerRow.split('|').filter((c, i, a) => !(i === 0 && c === '') && !(i === a.length - 1 && c === ''));
            tableHtml += '<thead><tr>' + ths.map(c => `<th>${formatInlineMarkdown(c.trim())}</th>`).join('') + '</tr></thead>';

            tableHtml += '<tbody>';
            for (let r = startBody; r < tableRows.length; r++) {
                const rowText = tableRows[r].trim();
                if (!rowText || /^\|?[\s\-:]+\|[\s\-:|]+$/.test(rowText)) continue;
                const tds = rowText.split('|').filter((c, i, a) => !(i === 0 && c === '') && !(i === a.length - 1 && c === ''));
                tableHtml += '<tr>' + tds.map(c => `<td>${formatInlineMarkdown(c.trim())}</td>`).join('') + '</tr>';
            }
            tableHtml += '</tbody></table></div>';
            html.push(tableHtml);
        }
        tableRows = [];
        inTable = false;
    }

    function flushAll() {
        flushParagraph();
        flushTable();
        flushLists();
        flushBlockquote();
    }

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const trimmed = line.trim();

        // Bloque de código cercado (```)
        if (/^```/.test(trimmed)) {
            if (inCodeBlock) {
                html.push(`<pre><code>${escapeHtml(codeBlockLines.join('\n'))}</code></pre>`);
                codeBlockLines = [];
                inCodeBlock = false;
            } else {
                flushAll();
                inCodeBlock = true;
            }
            continue;
        }

        if (inCodeBlock) {
            codeBlockLines.push(line);
            continue;
        }

        // Línea vacía
        if (!trimmed) {
            flushAll();
            continue;
        }

        // Regla horizontal
        if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
            flushAll();
            html.push('<hr class="doc-divider">');
            continue;
        }

        // Fila de tabla
        if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
            flushParagraph();
            flushLists();
            flushBlockquote();
            inTable = true;
            tableRows.push(trimmed);
            continue;
        } else if (inTable) {
            flushTable();
        }

        // Citas / Blockquotes
        if (trimmed.startsWith('>')) {
            flushParagraph();
            flushTable();
            flushLists();
            inBlockquote = true;
            blockquoteLines.push(formatInlineMarkdown(trimmed.replace(/^>\s*/, '')));
            continue;
        } else if (inBlockquote) {
            flushBlockquote();
        }

        // Encabezados
        if (trimmed.startsWith('#### ')) {
            flushAll();
            html.push(`<h4>${formatInlineMarkdown(trimmed.substring(5))}</h4>`);
            continue;
        }
        if (trimmed.startsWith('### ')) {
            flushAll();
            headingCount++;
            const id = `section-${headingCount}`;
            const title = formatInlineMarkdown(trimmed.substring(4));
            html.push(`<h3 id="${id}" class="doc-heading level-3">${title}</h3>`);
            continue;
        }
        if (trimmed.startsWith('## ')) {
            flushAll();
            headingCount++;
            const id = `section-${headingCount}`;
            const title = formatInlineMarkdown(trimmed.substring(3));
            html.push(`<h2 id="${id}" class="doc-heading level-2">${title}</h2>`);
            continue;
        }
        if (trimmed.startsWith('# ')) {
            flushAll();
            const rawTitle = trimmed.substring(2).trim();
            if (!firstH1) firstH1 = rawTitle;
            if (omitFirstH1 && !omittedFirstH1) {
                omittedFirstH1 = true;
            } else {
                html.push(`<h1>${formatInlineMarkdown(rawTitle)}</h1>`);
            }
            continue;
        }

        // Listas (con soporte de anidamiento por indentación)
        const leadingMatch = line.match(/^(\s*)/);
        const indent = leadingMatch ? leadingMatch[1].replace(/\t/g, '  ').length : 0;

        if (/^[-*]\s+/.test(trimmed)) {
            flushParagraph();
            flushTable();
            pushListItem('ul', indent, trimmed.replace(/^[-*]\s+/, ''));
            continue;
        }

        if (/^\d+\.\s+/.test(trimmed)) {
            flushParagraph();
            flushTable();
            pushListItem('ol', indent, trimmed.replace(/^\d+\.\s+/, ''));
            continue;
        }

        // Párrafo regular (agrupa líneas consecutivas y respeta hard breaks "  ")
        flushLists();
        const hasHardBreak = /  $/.test(line);
        paragraphLines.push({
            text: trimmed,
            hardBreak: hasHardBreak
        });
    }

    if (inCodeBlock) {
        html.push(`<pre><code>${escapeHtml(codeBlockLines.join('\n'))}</code></pre>`);
    }
    flushAll();

    return {
        html: html.join('\n'),
        firstH1
    };
}

const PEMTREE_TOC_LABELS = {
    '1. Información General y Deslinde Institucional': '1. Información General',
    'Deslinde Institucional y Naturaleza del Servicio': 'Deslinde Institucional',
    '2. Arquitectura de Privacidad y Modelo Híbrido': '2. Modelo de Privacidad',
    '3. Uso Anónimo y Almacenamiento Local (localStorage)': '3. Uso Anónimo',
    '¿Dónde y cómo se guardan estos datos?': 'Almacenamiento Local',
    '4. Uso Autenticado e Identidad Digital (OAuth 2.0)': '4. Uso Autenticado',
    'Proveedor de Autenticación': 'Proveedor',
    'Datos personales obtenidos de Google:': 'Datos de Google',
    'Finalidades del Tratamiento de Datos de Cuenta:': 'Finalidades',
    '5. Contenido Generado por el Usuario (UGC)': '5. Contenido de Usuarios',
    'A. Foro Comunitario de Discusión': 'Foro',
    'B. Reseñas y Recomendaciones de Docentes y Auxiliares': 'Reseñas de Docentes',
    'C. Directorio Colaborativo de Grupos de WhatsApp': 'Grupos de WhatsApp',
    'D. Sistema de Moderación y Reportes': 'Moderación y Reportes',
    '6. Notificaciones Web Push': '6. Notificaciones Push',
    '7. Proveedores de Servicios y Terceros (Subprocesadores)': '7. Proveedores y Terceros',
    '8. Cookies y Almacenamiento Web': '8. Cookies',
    '9. Medidas de Seguridad y Protección de Datos': '9. Seguridad',
    '10. Derechos de los Usuarios (Acceso, Rectificación y Supresión)': '10. Derechos de Usuario',
    '11. Privacidad de Menores de Edad': '11. Menores de Edad',
    '12. Cambios y Actualizaciones de la Política de Privacidad': '12. Cambios en la Política',
    '13. Canales de Contacto': '13. Contacto',
    '1. General Information and Institutional Disclaimer': '1. General Information',
    'Institutional Disclaimer and Nature of the Service': 'Institutional Disclaimer',
    '2. Privacy Architecture and Hybrid Operational Model': '2. Privacy Model',
    '3. Anonymous Use and Local Storage (localStorage)': '3. Anonymous Use',
    'Storage Mechanics': 'Local Storage',
    '4. Authenticated Use and Identity Management (OAuth 2.0)': '4. Authenticated Use',
    'Identity Provider': 'Provider',
    'Personal Data Collected via Google OAuth:': 'Google Account Data',
    'Legitimate Purposes of Account Data Processing:': 'Purposes',
    '5. User-Generated Content (UGC)': '5. User Content',
    'A. Community Discussion Forum': 'Forum',
    'B. Lecturer and Teaching Assistant Reviews': 'Instructor Reviews',
    'C. Collaborative WhatsApp Study Groups Directory': 'WhatsApp Groups',
    'D. Community Moderation and Reporting System': 'Moderation & Reports',
    '6. Web Push Notifications': '6. Push Notifications',
    '7. Third-Party Service Providers (Subprocessors)': '7. Third-Party Providers',
    '8. Cookies and Web Storage': '8. Cookies',
    '9. Security Measures and Data Protection': '9. Security',
    '10. User Rights (Access, Rectification, Erasure, and Control)': '10. User Rights',
    "11. Children's Privacy": "11. Children's Privacy",
    '12. Changes to This Privacy Policy': '12. Policy Changes',
    '13. Contact and Support Channels': '13. Contact'
};

function simplifyPemtreeTocLabel(text) {
    const trimmed = String(text ?? '').trim();
    if (PEMTREE_TOC_LABELS[trimmed]) {
        return PEMTREE_TOC_LABELS[trimmed];
    }
    return trimmed
        .replace(/\s*\([^)]*\)\s*/g, ' ')
        .replace(/:\s*$/, '')
        .replace(/\s+/g, ' ')
        .trim();
}

// Generar Índice de Contenidos (Estilo Microsoft Docs)
function generateTableOfContents(policyId = '') {
    const tocList = document.getElementById('toc-list');
    if (!tocList) return;

    const isPemtree = String(policyId).toLowerCase().includes('pemtree');

    const headings = document.querySelectorAll('#content .doc-heading');
    if (headings.length === 0) {
        tocList.innerHTML = '<li class="toc-item"><span style="color: var(--text-muted);">Sin secciones</span></li>';
        return;
    }

    tocList.innerHTML = '';

    const setActiveLink = (activeId) => {
        document.querySelectorAll('.toc-link').forEach(link => {
            link.classList.toggle('active', link.getAttribute('href') === `#${activeId}`);
        });
    };

    headings.forEach((heading, index) => {
        const id = heading.getAttribute('id');
        const text = heading.textContent;
        const level = heading.classList.contains('level-3') ? 'level-3' : 'level-2';

        const li = document.createElement('li');
        li.className = `toc-item ${level}`;

        const a = document.createElement('a');
        a.className = 'toc-link';
        a.href = `#${id}`;
        a.textContent = isPemtree ? simplifyPemtreeTocLabel(text) : text;

        if (index === 0) a.classList.add('active');

        a.addEventListener('click', (e) => {
            e.preventDefault();
            const targetEl = document.getElementById(id);
            if (targetEl) {
                targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
                history.replaceState(null, '', `#${id}`);
                setActiveLink(id);
            }
        });

        li.appendChild(a);
        tocList.appendChild(li);
    });

    const observerOptions = {
        root: null,
        rootMargin: '-80px 0px -70% 0px',
        threshold: 0
    };

    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                const id = entry.target.getAttribute('id');
                setActiveLink(id);
            }
        });
    }, observerOptions);

    headings.forEach(heading => observer.observe(heading));

    // Resaltar última sección al llegar al fondo del documento
    window.addEventListener('scroll', () => {
        if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
            const lastId = headings[headings.length - 1]?.getAttribute('id');
            if (lastId) setActiveLink(lastId);
        }
    }, { passive: true });

    // Respetar hash inicial en la URL si apunta a una sección válida
    if (window.location.hash) {
        const initialId = window.location.hash.slice(1);
        const target = document.getElementById(initialId);
        if (target && target.classList.contains('doc-heading')) {
            target.scrollIntoView({ behavior: 'auto', block: 'start' });
            setActiveLink(initialId);
        }
    }
}

// Cargar documento Markdown
async function loadPolicy() {
    const contentEl = document.getElementById('content');
    const titleEl = document.getElementById('page-title');
    const navTitleEl = document.getElementById('nav-policy-title');
    const platformEl = document.getElementById('doc-platform');
    const logoEl = document.getElementById('doc-app-logo');
    const tocListEl = document.getElementById('toc-list');

    try {
        let policiesData = null;
        try {
            const res = await fetch('./policies.json');
            if (res.ok) {
                policiesData = await res.json();
            }
        } catch {
            policiesData = null;
        }

        const params = new URLSearchParams(window.location.search);
        let policyId = params.get('id');
        if (!policyId && window.location.hash.startsWith('#id=')) {
            policyId = new URLSearchParams(window.location.hash.slice(1)).get('id');
            if (policyId && POLICY_ID_PATTERN.test(policyId)) {
                history.replaceState(null, '', `${window.location.pathname}?id=${encodeURIComponent(policyId)}`);
            }
        }
        if (!policyId) {
            policyId = policiesData?.policies?.[0]?.id || null;
        }
        if (!policyId) {
            throw new Error('No se especificó ninguna política.');
        }

        if (!POLICY_ID_PATTERN.test(policyId)) {
            throw new Error('Identificador de política no válido.');
        }

        let policyMeta = null;
        if (Array.isArray(policiesData?.policies)) {
            policyMeta = policiesData.policies.find(p => p.id === policyId) || null;
            if (!policyMeta) {
                throw new Error('No se encontró la política solicitada.');
            }
        }

        const normalizedId = policyId.toLowerCase();
        document.documentElement.lang = normalizedId.includes('_en_') ? 'en' : 'es';

        const formatDocTitle = (rawName) => String(rawName ?? '')
            .replace(/\s*[-—–]\s*(Español|English)\s*$/i, '')
            .replace(/\s*\((Web App|Google Play|Microsoft Store)\)\s*/i, '')
            .trim() || rawName;

        const formatPlatformMeta = (id) => {
            const lang = id.includes('_en_') ? 'English' : 'Español';
            if (id.includes('pemtree') || id.includes('web')) return `Web App · ${lang}`;
            if (id.includes('googleplay')) return `Google Play · ${lang}`;
            if (id.includes('microsoftstore')) return `Microsoft Store · ${lang}`;
            return lang;
        };

        if (policyMeta?.name) {
            const cleanTitle = formatDocTitle(policyMeta.name);
            document.title = `${cleanTitle} | Trébol Asociados`;
            if (titleEl) titleEl.textContent = cleanTitle;
            if (navTitleEl) navTitleEl.textContent = cleanTitle;
        }

        if (platformEl) {
            platformEl.textContent = formatPlatformMeta(normalizedId);
        }

        const verificationFooterEl = document.getElementById('doc-verification-footer');
        if (verificationFooterEl && policyMeta?.signed && policyMeta?.signature) {
            const algo = policyMeta.signature.algorithm || 'RSA-SHA256';
            const hash = policyMeta.signature.hash || '';
            const shortHash = hash ? `${hash.slice(0, 16)}…${hash.slice(-8)}` : '';
            verificationFooterEl.textContent = shortHash
                ? `Firma digital ${algo} · SHA-256: ${shortHash}`
                : `Firma digital ${algo}`;
            verificationFooterEl.hidden = false;
        }

        if (logoEl) {
            if (normalizedId.includes('pemtree')) {
                logoEl.src = './assets/Logo%20Tr%C3%A9bol%20Asociados_sinFondo.png';
                logoEl.alt = 'PEMTREE';
            } else if (normalizedId.includes('googleplay') || normalizedId.includes('microsoftstore') || normalizedId.includes('samnu') || normalizedId.includes('sanmu')) {
                logoEl.src = './assets/Logo%20SANMU%20-%2071x71.png';
                logoEl.alt = 'SAMNU';
            } else {
                logoEl.src = './assets/Logo%20Tr%C3%A9bol%20Asociados_sinFondo.png';
                logoEl.alt = 'Trébol Asociados';
            }
        }

        const mdFile = policyMeta?.file || `${policyId}.md`;
        const mdResponse = await fetch(`./politicas/${mdFile}`);
        if (!mdResponse.ok) {
            throw new Error('No se encontró el archivo de la política.');
        }

        const contentType = (mdResponse.headers.get('content-type') || '').toLowerCase();
        const mdContent = await mdResponse.text();
        if (contentType.includes('text/html') || /^\s*<(?:!doctype|html)\b/i.test(mdContent)) {
            throw new Error('El recurso obtenido no corresponde a un documento Markdown válido.');
        }

        const { html, firstH1 } = markdownToHtmlWithIds(stripRedundantLeadMetadata(mdContent), { omitFirstH1: true });
        if (!policyMeta?.name && firstH1) {
            document.title = `${firstH1} | Trébol Asociados`;
            if (titleEl) titleEl.textContent = firstH1;
            if (navTitleEl) navTitleEl.textContent = firstH1;
        }

        if (contentEl) contentEl.innerHTML = html;

        generateTableOfContents(policyId);

    } catch (error) {
        document.title = 'Error al cargar | Trébol Asociados';
        if (titleEl) titleEl.textContent = 'Error al cargar el documento';
        if (navTitleEl) navTitleEl.textContent = 'Documento no encontrado';
        if (platformEl) platformEl.textContent = 'No disponible';
        if (tocListEl) {
            tocListEl.innerHTML = '<li class="toc-item"><span style="color: var(--text-muted);">Sin secciones</span></li>';
        }
        if (contentEl) {
            contentEl.innerHTML = `
                <div style="color: #A80000; padding: 32px 0; text-align: center; margin: 24px 0;">
                    <div style="margin-bottom: 12px;"><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#A80000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg></div>
                    <h3 style="color: #A80000; margin-bottom: 8px;">Error al cargar el documento</h3>
                    <p style="color: var(--text-secondary);">${escapeHtml(error.message)}</p>
                    <a href="./index.html" class="back-btn" aria-label="Volver" title="Volver" style="margin-top: 16px; display: inline-flex;">
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"></polyline></svg>
                    </a>
                </div>
            `;
        }
    }
}

// Elevación dinámica de barra superior al hacer scroll
function setupScrollElevation() {
    const nav = document.querySelector('.reader-nav');
    if (!nav) return;
    window.addEventListener('scroll', () => {
        if (window.scrollY > 10) {
            nav.classList.add('scrolled');
        } else {
            nav.classList.remove('scrolled');
        }
    }, { passive: true });
}

// Menús y submenús móviles interactivos
function setupMobileSubmenus() {
    const menuBtn = document.getElementById('mobile-menu-btn');
    const submenu = document.getElementById('mobile-submenu');
    const mobileCopyBtn = document.getElementById('mobile-copy-btn');
    const mobilePrintBtn = document.getElementById('mobile-print-btn');

    const closeSubmenu = () => {
        if (!submenu) return;
        submenu.classList.remove('active');
        if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false');
    };

    if (menuBtn && submenu) {
        menuBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            const isActive = submenu.classList.toggle('active');
            menuBtn.setAttribute('aria-expanded', String(isActive));
        });

        document.addEventListener('click', (e) => {
            if (!submenu.contains(e.target) && !menuBtn.contains(e.target)) {
                closeSubmenu();
            }
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && submenu.classList.contains('active')) {
                closeSubmenu();
            }
        });

        submenu.querySelectorAll('.contact-trigger').forEach(trigger => {
            trigger.addEventListener('click', closeSubmenu);
        });
    }

    if (mobileCopyBtn) {
        mobileCopyBtn.addEventListener('click', () => {
            closeSubmenu();
            copyToClipboard(window.location.href).then(() => {
                showToast('Enlace copiado al portapapeles');
            }).catch(err => {
                alert('No se pudo copiar el enlace: ' + err.message);
            });
        });
    }

    if (mobilePrintBtn) {
        mobilePrintBtn.addEventListener('click', () => {
            closeSubmenu();
            window.print();
        });
    }

    // Acordeón plegable para Tabla de Contenidos (TOC) en modo móvil/tableta
    const tocHeader = document.getElementById('toc-header');
    const tocSidebar = document.getElementById('toc-sidebar');
    const tocList = document.getElementById('toc-list');

    if (tocHeader && tocSidebar) {
        const toggleToc = () => {
            tocSidebar.classList.toggle('expanded');
            const isExp = tocSidebar.classList.contains('expanded');
            tocHeader.setAttribute('aria-expanded', String(isExp));
        };

        tocHeader.addEventListener('click', toggleToc);
        tocHeader.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                toggleToc();
            }
        });

        if (tocList) {
            tocList.addEventListener('click', (e) => {
                if (e.target.tagName === 'A' || e.target.closest('a')) {
                    if (window.innerWidth <= 900) {
                        tocSidebar.classList.remove('expanded');
                        tocHeader.setAttribute('aria-expanded', 'false');
                    }
                }
            });
        }
    }
}

// Barra de progreso de lectura
function setupReadingProgress() {
    const bar = document.getElementById('reading-progress-bar');
    if (!bar) return;

    const updateProgress = () => {
        const scrollTop = window.scrollY || document.documentElement.scrollTop;
        const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
        const progress = maxScroll > 0 ? Math.min(100, Math.max(0, (scrollTop / maxScroll) * 100)) : 0;
        bar.style.width = `${progress.toFixed(1)}%`;
    };

    window.addEventListener('scroll', updateProgress, { passive: true });
    window.addEventListener('resize', updateProgress, { passive: true });
    updateProgress();
}

// Inicialización
document.addEventListener('DOMContentLoaded', () => {
    initReaderTools();
    setupBackLinkTransition();
    loadPolicy();
    enablePageTransition();
    setupScrollElevation();
    setupReadingProgress();
    setupMobileSubmenus();
});
