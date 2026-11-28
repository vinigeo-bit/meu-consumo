/**
 * MEU CONSUMO — backend em Google Apps Script, vinculado à planilha.
 *
 * Responsabilidades:
 *  - buscar a página oficial da NFC-e na SEFAZ-RS a partir do QR Code
 *    (o navegador não consegue fazer isso diretamente por causa de CORS);
 *  - gravar e ler os dados nas abas da planilha (a planilha É o banco de dados);
 *  - garantir que reenvios não dupliquem registros (upsert por id + trava).
 *
 * Propriedades do script (Configurações do projeto → Propriedades do script):
 *  APP_TOKEN   gerada por setup() — código secreto digitado no app
 */

/** Somente estes endereços oficiais podem ser consultados (evita uso do servidor como proxy aberto). */
const NFCE_HOSTS = ['dfe-portal.svrs.rs.gov.br', 'www.sefaz.rs.gov.br', 'sefaz.rs.gov.br'];
const NFCE_PORTAL = 'https://dfe-portal.svrs.rs.gov.br/Dfe/QrCodeNFce?p=';
const MAX_REDIRECTS = 5;
const MAX_HTML_CHARS = 3 * 1024 * 1024;
const BROWSER_UA = 'Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Mobile Safari/537.36';
const UNITS = ['g', 'kg', 'ml', 'l', 'un'];

const TABS = {
  categories: { name: 'Categorias', cols: ['id', 'nome', 'cor'] },
  stores: { name: 'Estabelecimentos', cols: ['id', 'nome', 'cnpj', 'cidade', 'criado_em'] },
  products: { name: 'Produtos', cols: ['id', 'nome', 'marca', 'tamanho_embalagem', 'unidade_embalagem', 'categoria_id', 'chave', 'criado_em'] },
  receipts: { name: 'Compras', cols: ['id', 'data', 'estabelecimento_id', 'estabelecimento', 'total', 'desconto', 'qtd_itens', 'chave_acesso', 'impressao_digital', 'criado_em', 'atualizado_em'] },
  items: { name: 'Itens', cols: ['id', 'compra_id', 'data', 'estabelecimento_id', 'produto_id', 'produto', 'texto_nota', 'quantidade', 'unidade', 'preco_unitario', 'desconto', 'total', 'categoria_id', 'categoria'] },
  prices: { name: 'Histórico de preços', cols: ['id', 'produto_id', 'produto', 'estabelecimento_id', 'estabelecimento', 'data', 'preco_pago', 'preco_normalizado', 'unidade_base', 'compra_id'] },
};
/** Colunas em reais (o app trabalha em centavos inteiros; a planilha mostra R$). */
const MONEY_COLS = { receipts: ['total', 'desconto'], items: ['preco_unitario', 'desconto', 'total'], prices: ['preco_pago', 'preco_normalizado'] };
const DATE_COLS = { receipts: ['data'], items: ['data'], prices: ['data'] };

const DEFAULT_CATEGORIES = [
  ['cat-mercearia', 'Mercearia', '#0f766e'],
  ['cat-hortifruti', 'Hortifrúti', '#65a30d'],
  ['cat-carnes', 'Carnes e peixes', '#b45309'],
  ['cat-laticinios', 'Laticínios e frios', '#0369a1'],
  ['cat-padaria', 'Padaria', '#a16207'],
  ['cat-bebidas', 'Bebidas', '#ca8a04'],
  ['cat-limpeza', 'Limpeza', '#7c3aed'],
  ['cat-higiene', 'Higiene e beleza', '#db2777'],
  ['cat-farmacia', 'Farmácia', '#dc2626'],
  ['cat-pet', 'Pet', '#0891b2'],
  ['cat-casa', 'Casa e utilidades', '#475569'],
  ['cat-outros', 'Outros', '#94a3b8'],
];

// ---------------------------------------------------------------- HTTP

function doGet() {
  return json_({ ok: true, app: 'Meu Consumo', api: 1 });
}

function doPost(e) {
  try {
    const req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    checkToken_(req.token);
    const handler = ACTIONS_[req.action];
    if (!handler) throw apiError_('UNKNOWN_ACTION', 'Ação desconhecida.');
    return json_({ ok: true, data: handler(req.payload || {}) });
  } catch (err) {
    if (!err.code) console.error(err && err.stack ? err.stack : err);
    return json_({
      ok: false,
      error: { code: err.code || 'INTERNAL', message: err.code ? err.message : 'Erro interno no servidor: ' + err.message, details: err.details || null },
    });
  }
}

const ACTIONS_ = {
  ping: function () { return { ok: true }; },
  getData: getData_,
  fetchNfce: fetchNfce_,
  saveReceipt: saveReceipt_,
  deleteReceipt: deleteReceipt_,
};

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function apiError_(code, message, details) {
  const e = new Error(message);
  e.code = code;
  e.details = details;
  return e;
}

function prop_(key) {
  return PropertiesService.getScriptProperties().getProperty(key);
}

function checkToken_(token) {
  const expected = prop_('APP_TOKEN');
  if (!expected) throw apiError_('NOT_CONFIGURED', 'Servidor sem APP_TOKEN. Execute a função setup() no editor do Apps Script.');
  const given = String(token || '');
  let diff = given.length ^ expected.length;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ given.charCodeAt(i % (given.length || 1));
  if (diff !== 0) throw apiError_('UNAUTHORIZED', 'Código de acesso inválido.');
}

// ---------------------------------------------------------------- Configuração inicial

/** Execute uma vez pelo editor: cria as abas, as categorias e o código de acesso. */
function setup() {
  Object.keys(TABS).forEach(ensureTab_);
  const cats = readTable_('categories');
  if (cats.length === 0) {
    upsert_('categories', DEFAULT_CATEGORIES.map(function (c) { return { id: c[0], nome: c[1], cor: c[2] }; }));
  }
  const props = PropertiesService.getScriptProperties();
  let token = props.getProperty('APP_TOKEN');
  if (!token) {
    token = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
    props.setProperty('APP_TOKEN', token);
  }
  Logger.log('Abas prontas. Código de acesso para o app (guarde em local seguro):\n' + token);
  return token;
}

// ---------------------------------------------------------------- Planilha

function ss_() {
  return SpreadsheetApp.getActiveSpreadsheet();
}

function ensureTab_(key) {
  const def = TABS[key];
  const ss = ss_();
  let sheet = ss.getSheetByName(def.name);
  if (!sheet) sheet = ss.insertSheet(def.name);
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, def.cols.length).setValues([def.cols]).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function isDate_(v) {
  return Object.prototype.toString.call(v) === '[object Date]';
}

/** "2026-11-27" → Date ao meio-dia (evita mudar de dia por fuso horário). */
function isoToDate_(iso) {
  const p = String(iso).split('-').map(Number);
  return new Date(p[0], p[1] - 1, p[2], 12, 0, 0);
}

function toCell_(key, col, value) {
  if (value === undefined || value === null) return '';
  if ((MONEY_COLS[key] || []).indexOf(col) >= 0) return Math.round(value) / 100;
  if ((DATE_COLS[key] || []).indexOf(col) >= 0) return isoToDate_(value);
  return value;
}

function fromCell_(key, col, value, tz) {
  if (value === '' || value === null || value === undefined) return null;
  if ((MONEY_COLS[key] || []).indexOf(col) >= 0) return Math.round(Number(value) * 100);
  if (isDate_(value)) return Utilities.formatDate(value, tz, 'yyyy-MM-dd');
  return value;
}

function readTable_(key) {
  const def = TABS[key];
  const sheet = ensureTab_(key);
  const last = sheet.getLastRow();
  if (last < 2) return [];
  const tz = ss_().getSpreadsheetTimeZone();
  const values = sheet.getRange(2, 1, last - 1, def.cols.length).getValues();
  return values
    .filter(function (row) { return row[0] !== ''; })
    .map(function (row) {
      const obj = {};
      def.cols.forEach(function (c, i) { obj[c] = fromCell_(key, c, row[i], tz); });
      return obj;
    });
}

/**
 * Insere ou atualiza registros pela coluna `id`.
 * Reenviar o mesmo registro (ex.: nova tentativa após falha de rede) NUNCA cria linha duplicada.
 */
function upsert_(key, records) {
  if (!records.length) return;
  const def = TABS[key];
  const sheet = ensureTab_(key);
  const last = sheet.getLastRow();
  const ids = last >= 2 ? sheet.getRange(2, 1, last - 1, 1).getValues().map(function (r) { return String(r[0]); }) : [];
  const rowById = {};
  ids.forEach(function (id, i) { if (id) rowById[id] = i + 2; });

  const toAppend = [];
  const seen = {};
  records.forEach(function (rec) {
    if (seen[rec.id]) return; // ignora repetição dentro do mesmo lote
    seen[rec.id] = true;
    const row = def.cols.map(function (c) { return toCell_(key, c, rec[c]); });
    if (rowById[rec.id]) sheet.getRange(rowById[rec.id], 1, 1, row.length).setValues([row]);
    else toAppend.push(row);
  });
  if (toAppend.length) {
    const start = sheet.getLastRow() + 1;
    sheet.getRange(start, 1, toAppend.length, def.cols.length).setValues(toAppend);
  }
  formatColumns_(key, sheet);
}

function formatColumns_(key, sheet) {
  const def = TABS[key];
  const rows = sheet.getLastRow() - 1;
  if (rows < 1) return;
  (MONEY_COLS[key] || []).forEach(function (c) {
    sheet.getRange(2, def.cols.indexOf(c) + 1, rows, 1).setNumberFormat('"R$" #,##0.00');
  });
  (DATE_COLS[key] || []).forEach(function (c) {
    sheet.getRange(2, def.cols.indexOf(c) + 1, rows, 1).setNumberFormat('dd/mm/yyyy');
  });
}

// ---------------------------------------------------------------- Leitura dos dados

function getData_() {
  const categories = readTable_('categories').map(function (c) { return { id: c.id, name: c.nome, color: c.cor || '#94a3b8' }; });
  const stores = readTable_('stores').map(function (s) {
    return { id: s.id, name: s.nome, cnpj: s.cnpj ? String(s.cnpj) : undefined, city: s.cidade || undefined };
  });
  const products = readTable_('products').map(function (p) {
    return {
      id: p.id, canonicalName: p.nome, brand: p.marca || undefined,
      packageSize: p.tamanho_embalagem === null ? undefined : Number(p.tamanho_embalagem),
      packageUnit: p.unidade_embalagem || undefined, categoryId: p.categoria_id || 'cat-outros',
    };
  });
  const itemsByReceipt = {};
  readTable_('items').forEach(function (i) {
    (itemsByReceipt[i.compra_id] = itemsByReceipt[i.compra_id] || []).push({
      id: i.id, productId: i.produto_id || undefined, rawName: String(i.texto_nota || ''),
      quantity: Number(i.quantidade), unit: i.unidade, unitPrice: i.preco_unitario || 0,
      discount: i.desconto || 0, total: i.total || 0, categoryId: i.categoria_id || 'cat-outros',
    });
  });
  const receipts = readTable_('receipts').map(function (r) {
    return {
      id: r.id, storeId: r.estabelecimento_id, purchasedAt: r.data, total: r.total || 0, discount: r.desconto || 0,
      accessKey: r.chave_acesso ? String(r.chave_acesso) : undefined, items: itemsByReceipt[r.id] || [],
      status: 'confirmed', syncStatus: 'synced', source: 'real',
    };
  });
  return { categories: categories, stores: stores, products: products, receipts: receipts };
}

// ---------------------------------------------------------------- Gravação

function assert_(cond, message) {
  if (!cond) throw apiError_('INVALID', message);
}

function isCents_(v) { return typeof v === 'number' && Math.round(v) === v && v >= 0; }
function isIso_(v) { return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v); }

function validateSave_(p) {
  const r = p.receipt;
  assert_(r && typeof r.id === 'string' && r.id, 'Nota sem identificador.');
  assert_(isIso_(r.purchasedAt), 'Data da compra inválida.');
  assert_(isCents_(r.total) && isCents_(r.discount), 'Valores da nota inválidos.');
  assert_(p.store && p.store.id && p.store.name && r.storeId === p.store.id, 'Estabelecimento inválido.');
  assert_(Array.isArray(r.items) && r.items.length > 0, 'A nota precisa ter ao menos um item.');
  r.items.forEach(function (i, n) {
    const label = 'Item ' + (n + 1) + ': ';
    assert_(i.id && i.rawName !== undefined, label + 'sem identificador.');
    assert_(typeof i.quantity === 'number' && i.quantity > 0, label + 'quantidade inválida.');
    assert_(UNITS.indexOf(i.unit) >= 0, label + 'unidade inválida.');
    assert_(isCents_(i.unitPrice) && isCents_(i.discount) && isCents_(i.total), label + 'valores inválidos.');
  });
  (p.products || []).forEach(function (pr) { assert_(pr.id && pr.canonicalName, 'Produto inválido.'); });
}

function fingerprint_(storeId, date, total) {
  return storeId + '|' + date + '|' + total;
}

/**
 * Grava uma nota confirmada pelo usuário.
 * payload: { receipt, store, products, priceHistory, force }
 */
function saveReceipt_(p) {
  validateSave_(p);
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const r = p.receipt;
    const now = new Date().toISOString();
    const fp = fingerprint_(r.storeId, r.purchasedAt, r.total);
    const existing = readTable_('receipts');
    const same = existing.filter(function (x) { return x.id === r.id; })[0];

    if (!same && !p.force) {
      const dup = existing.filter(function (x) {
        return (r.accessKey && x.chave_acesso && String(x.chave_acesso) === r.accessKey) || x.impressao_digital === fp;
      })[0];
      if (dup) {
        throw apiError_('DUPLICATE', 'Esta nota parece já ter sido registrada.', { id: dup.id, data: dup.data, total: dup.total });
      }
    }

    const storeName = p.store.name;
    const productNames = {};
    readTable_('products').forEach(function (x) { productNames[x.id] = x.nome; });
    (p.products || []).forEach(function (x) { productNames[x.id] = x.canonicalName; });
    const categoryNames = {};
    readTable_('categories').forEach(function (c) { categoryNames[c.id] = c.nome; });

    upsert_('stores', [{ id: p.store.id, nome: storeName, cnpj: p.store.cnpj || '', cidade: p.store.city || '', criado_em: now }]);
    upsert_('products', (p.products || []).map(function (x) {
      return {
        id: x.id, nome: x.canonicalName, marca: x.brand || '', tamanho_embalagem: x.packageSize === undefined ? '' : x.packageSize,
        unidade_embalagem: x.packageUnit || '', categoria_id: x.categoryId, chave: x.key || '', criado_em: now,
      };
    }));
    upsert_('receipts', [{
      id: r.id, data: r.purchasedAt, estabelecimento_id: r.storeId, estabelecimento: storeName, total: r.total,
      desconto: r.discount, qtd_itens: r.items.length, chave_acesso: r.accessKey || '', impressao_digital: fp,
      criado_em: same ? same.criado_em : now, atualizado_em: now,
    }]);
    upsert_('items', r.items.map(function (i) {
      return {
        id: i.id, compra_id: r.id, data: r.purchasedAt, estabelecimento_id: r.storeId, produto_id: i.productId || '',
        produto: i.productId ? productNames[i.productId] || '' : '', texto_nota: i.rawName, quantidade: i.quantity,
        unidade: i.unit, preco_unitario: i.unitPrice, desconto: i.discount, total: i.total,
        categoria_id: i.categoryId, categoria: categoryNames[i.categoryId] || '',
      };
    }));
    upsert_('prices', (p.priceHistory || []).map(function (h) {
      return {
        id: h.itemId, produto_id: h.productId, produto: productNames[h.productId] || '', estabelecimento_id: h.storeId,
        estabelecimento: storeName, data: h.date, preco_pago: h.unitPrice, preco_normalizado: h.normalizedPrice,
        unidade_base: h.baseUnit, compra_id: r.id,
      };
    }));
    return { id: r.id, created: !same };
  } finally {
    lock.releaseLock();
  }
}

// ---------------------------------------------------------------- Exclusão

/**
 * Apaga as linhas cuja coluna `col` tem o valor `value`.
 * Remove de baixo para cima, em blocos contíguos, para não deslocar as linhas ainda não lidas.
 */
function deleteWhere_(key, col, value) {
  const def = TABS[key];
  const sheet = ensureTab_(key);
  const last = sheet.getLastRow();
  if (last < 2) return 0;
  const idx = def.cols.indexOf(col) + 1;
  const values = sheet.getRange(2, idx, last - 1, 1).getValues();
  let removed = 0;
  let r = values.length - 1;
  while (r >= 0) {
    if (String(values[r][0]) !== value) { r--; continue; }
    let start = r;
    while (start - 1 >= 0 && String(values[start - 1][0]) === value) start--;
    sheet.deleteRows(start + 2, r - start + 1);
    removed += r - start + 1;
    r = start - 1;
  }
  return removed;
}

/**
 * Exclui uma nota: a linha em Compras, seus itens e seus registros de preço.
 * Produtos e estabelecimentos são mantidos (podem estar em outras notas).
 * payload: { id }
 */
function deleteReceipt_(p) {
  assert_(typeof p.id === 'string' && p.id, 'Nota sem identificador.');
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const receipts = deleteWhere_('receipts', 'id', p.id);
    const items = deleteWhere_('items', 'compra_id', p.id);
    const prices = deleteWhere_('prices', 'compra_id', p.id);
    return { id: p.id, deleted: receipts > 0, items: items, prices: prices };
  } finally {
    lock.releaseLock();
  }
}

// ---------------------------------------------------------------- Consulta da NFC-e (SEFAZ-RS)

/**
 * Aceita a URL do QR Code ou apenas a chave de acesso (44 dígitos).
 * Retorna a URL https normalizada, ou lança erro se não for um portal oficial permitido.
 */
function normalizeNfceUrl_(raw) {
  let s = String(raw || '').trim();
  const digits = s.replace(/\s/g, '');
  if (/^\d{44}$/.test(digits)) return NFCE_PORTAL + digits;
  s = s.replace(/\|/g, '%7C').replace(/^http:\/\//i, 'https://');
  const m = /^https:\/\/([^\/?#:]+)(?:[\/?#]|$)/i.exec(s);
  if (!m || NFCE_HOSTS.indexOf(m[1].toLowerCase()) < 0) {
    throw apiError_('NFCE_UNSUPPORTED', 'Este QR Code não é de uma NFC-e do Rio Grande do Sul.');
  }
  return s;
}

function resolveUrl_(base, location) {
  if (/^https?:\/\//i.test(location)) return location;
  const origin = /^(https:\/\/[^\/]+)/i.exec(base)[1];
  if (location.charAt(0) === '/') return origin + location;
  return base.replace(/[^\/]*$/, '') + location;
}

function header_(headers, name) {
  const key = Object.keys(headers || {}).filter(function (k) { return k.toLowerCase() === name; })[0];
  return key ? String(headers[key]) : '';
}

function fetchPortal_(url) {
  let current = url;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    let res;
    try {
      res = UrlFetchApp.fetch(current, {
        method: 'get', followRedirects: false, muteHttpExceptions: true, validateHttpsCertificates: true,
        headers: { 'User-Agent': BROWSER_UA, Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8' },
      });
    } catch (e) {
      throw apiError_('NFCE_UNAVAILABLE', 'Não foi possível acessar o portal da SEFAZ-RS. Tente novamente em alguns minutos.');
    }
    const status = res.getResponseCode();
    const headers = res.getHeaders();
    if (status >= 300 && status < 400) {
      const loc = header_(headers, 'location');
      if (!loc) break;
      current = normalizeNfceUrl_(resolveUrl_(current, loc));
      continue;
    }
    if (status !== 200) {
      throw apiError_('NFCE_UNAVAILABLE', 'O portal da SEFAZ-RS respondeu com erro (' + status + '). Tente novamente mais tarde.');
    }
    const ct = header_(headers, 'content-type');
    const cs = /charset=([\w-]+)/i.exec(ct);
    const html = res.getContentText(cs ? cs[1] : 'UTF-8');
    if (html.length > MAX_HTML_CHARS) throw apiError_('NFCE_UNAVAILABLE', 'Resposta inesperada do portal da SEFAZ-RS.');
    return { html: html, url: current };
  }
  throw apiError_('NFCE_UNAVAILABLE', 'O portal da SEFAZ-RS redirecionou demais.');
}

/**
 * payload: { url } — URL do QR Code ou chave de acesso.
 * Devolve o HTML oficial; a interpretação é feita no app (mais fácil de testar e corrigir).
 */
function fetchNfce_(p) {
  let page = fetchPortal_(normalizeNfceUrl_(p.url));
  // A página antiga da SEFAZ-RS pode embutir a consulta em um iframe do portal SVRS.
  if (page.html.indexOf('tabResult') < 0) {
    const iframe = /<iframe[^>]+src=["']([^"']+)["']/i.exec(page.html);
    if (iframe) {
      const src = iframe[1].replace(/&amp;/g, '&');
      page = fetchPortal_(normalizeNfceUrl_(resolveUrl_(page.url, src)));
    }
  }
  if (page.html.indexOf('tabResult') < 0) {
    throw apiError_('NFCE_NOT_FOUND', 'A SEFAZ-RS não retornou os itens desta nota. Notas recém-emitidas podem levar alguns minutos para aparecer; tente novamente mais tarde.');
  }
  return { html: page.html, url: page.url };
}
