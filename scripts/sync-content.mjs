import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const dataDir = path.join(rootDir, 'data');
const imagesDir = path.join(rootDir, 'images');
const generatedDir = path.join(rootDir, '.generated');
const generatedDataDir = path.join(generatedDir, 'data');
const generatedImagesDir = path.join(generatedDir, 'images');

const currencyFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

const STATUS_LABELS = {
  available: 'Disponível',
  reserved: 'Reservado',
  sold: 'Vendido',
};

function parseCsv(csvText) {
  const rows = [];
  let value = '';
  let row = [];
  let insideQuotes = false;

  for (let index = 0; index < csvText.length; index += 1) {
    const char = csvText[index];
    const nextChar = csvText[index + 1];

    if (char === '"') {
      if (insideQuotes && nextChar === '"') {
        value += '"';
        index += 1;
      } else {
        insideQuotes = !insideQuotes;
      }
      continue;
    }

    if (char === ',' && !insideQuotes) {
      row.push(value);
      value = '';
      continue;
    }

    if ((char === '\n' || char === '\r') && !insideQuotes) {
      if (char === '\r' && nextChar === '\n') {
        index += 1;
      }
      row.push(value);
      value = '';
      if (row.some((cell) => cell !== '')) {
        rows.push(row);
      }
      row = [];
      continue;
    }

    value += char;
  }

  if (value.length > 0 || row.length > 0) {
    row.push(value);
    if (row.some((cell) => cell !== '')) {
      rows.push(row);
    }
  }

  if (rows.length === 0) {
    return [];
  }

  const [headers, ...entries] = rows;
  return entries.map((entry, rowIndex) => {
    const mapped = {};
    headers.forEach((header, columnIndex) => {
      mapped[header.trim()] = (entry[columnIndex] ?? '').trim();
    });
    mapped.__row = rowIndex + 2;
    return mapped;
  });
}

function normalizePrice(value) {
  const raw = String(value).trim();
  if (!raw) {
    return Number.NaN;
  }

  if (raw.includes(',') && raw.includes('.')) {
    return Number.parseFloat(raw.replace(/\./g, '').replace(',', '.'));
  }

  if (raw.includes(',')) {
    return Number.parseFloat(raw.replace(',', '.'));
  }

  return Number.parseFloat(raw);
}

function normalizePercentage(value) {
  const raw = String(value ?? '').trim();
  if (!raw) {
    return 0;
  }

  if (raw.includes(',')) {
    return Number.parseFloat(raw.replace(',', '.'));
  }

  return Number.parseFloat(raw);
}

function normalizeWhatsAppNumber(value) {
  return String(value || '').replace(/\D/g, '');
}

async function ensureDirectories() {
  await fs.rm(generatedDir, { recursive: true, force: true });
  await fs.mkdir(generatedDataDir, { recursive: true });
  await fs.mkdir(generatedImagesDir, { recursive: true });
}

async function loadSourceFiles() {
  const [csvText, configText] = await Promise.all([
    fs.readFile(path.join(dataDir, 'items.csv'), 'utf8'),
    fs.readFile(path.join(dataDir, 'config.json'), 'utf8'),
  ]);

  const config = JSON.parse(configText);
  const items = parseCsv(csvText);

  if (!Array.isArray(items) || items.length === 0) {
    throw new Error('O arquivo data/items.csv está vazio ou inválido.');
  }

  return { csvText, config, items };
}

async function processImage(fileName) {
  if (path.isAbsolute(fileName) || fileName.includes('..') || fileName.includes('\\')) {
    throw new Error(`Nome de imagem inválido: ${fileName}`);
  }

  if (fileName.includes('/')) {
    throw new Error(`Imagem deve estar na raiz de images/: ${fileName}`);
  }

  const sourcePath = path.join(imagesDir, fileName);
  const fileExists = await fs
    .access(sourcePath)
    .then(() => true)
    .catch(() => false);

  if (!fileExists) {
    throw new Error(`Imagem não encontrada: images/${fileName}`);
  }

  const extension = path.extname(fileName);
  const baseName = path.basename(fileName, extension);
  const optimizedWebpName = `${baseName}--optimized.webp`;
  const thumbnailJpgName = `${baseName}--thumb.jpg`;
  const thumbnailWebpName = `${baseName}--thumb.webp`;

  await fs.copyFile(sourcePath, path.join(generatedImagesDir, fileName));

  const image = sharp(sourcePath, { failOn: 'none' }).rotate();
  const metadata = await image.metadata();

  await image
    .clone()
    .resize({ width: 1600, withoutEnlargement: true })
    .webp({ quality: 84 })
    .toFile(path.join(generatedImagesDir, optimizedWebpName));

  await image
    .clone()
    .resize({ width: 640, height: 480, fit: 'cover', position: 'attention' })
    .jpeg({ quality: 82, mozjpeg: true })
    .toFile(path.join(generatedImagesDir, thumbnailJpgName));

  await image
    .clone()
    .resize({ width: 640, height: 480, fit: 'cover', position: 'attention' })
    .webp({ quality: 80 })
    .toFile(path.join(generatedImagesDir, thumbnailWebpName));

  return {
    original: `images/${fileName}`,
    optimizedWebp: `images/${optimizedWebpName}`,
    thumbnail: `images/${thumbnailJpgName}`,
    thumbnailWebp: `images/${thumbnailWebpName}`,
    width: metadata.width ?? 0,
    height: metadata.height ?? 0,
  };
}

async function buildCatalog() {
  await ensureDirectories();
  const { csvText, config, items } = await loadSourceFiles();

  const whatsappNumber = normalizeWhatsAppNumber(config.whatsappNumber);
  if (!whatsappNumber) {
    throw new Error('Defina um número válido em data/config.json > whatsappNumber.');
  }

  const imageCache = new Map();
  const categories = new Set();
  const usedIds = new Set();

  const catalogItems = [];

  for (const item of items) {
    const itemId = String(item.id || '').trim();
    if (!itemId) {
      throw new Error(`ID obrigatório ausente na linha ${item.__row}.`);
    }
    if (!/^[a-z0-9-]+$/.test(itemId)) {
      throw new Error(`ID inválido na linha ${item.__row}: ${item.id}`);
    }
    if (usedIds.has(itemId)) {
      throw new Error(`ID duplicado na linha ${item.__row}: ${item.id}`);
    }
    usedIds.add(itemId);

    const title = String(item.title || '').trim();
    if (!title) {
      throw new Error(`Título obrigatório ausente na linha ${item.__row}.`);
    }

    const category = String(item.category || '').trim();
    if (!category) {
      throw new Error(`Categoria obrigatória ausente na linha ${item.__row}.`);
    }

    const dimensions = String(item.dimensions || '').trim();
    if (!dimensions) {
      throw new Error(`Medidas obrigatórias ausentes na linha ${item.__row}.`);
    }

    const status = item.status?.toLowerCase();
    if (!STATUS_LABELS[status]) {
      throw new Error(`Status inválido na linha ${item.__row}: ${item.status}`);
    }

    const price = normalizePrice(item.price);
    if (!Number.isFinite(price)) {
      throw new Error(`Preço inválido na linha ${item.__row}: ${item.price}`);
    }

    const discountPercent = normalizePercentage(item.discount_percent);
    if (!Number.isFinite(discountPercent) || discountPercent < 0 || discountPercent >= 100) {
      throw new Error(`Desconto inválido na linha ${item.__row}: ${item.discount_percent}`);
    }

    const finalPrice = Number((price * (1 - discountPercent / 100)).toFixed(2));

    const imageFiles = String(item.images || '')
      .split('|')
      .map((entry) => entry.trim())
      .filter(Boolean);

    if (imageFiles.length === 0) {
      throw new Error(`Nenhuma imagem informada na linha ${item.__row}.`);
    }

    const images = [];
    for (const fileName of imageFiles) {
      if (!imageCache.has(fileName)) {
        imageCache.set(fileName, await processImage(fileName));
      }
      images.push(imageCache.get(fileName));
    }

    categories.add(category);

    catalogItems.push({
      id: itemId,
      title,
      description: item.description,
      price: finalPrice,
      originalPrice: price,
      formattedPrice: currencyFormatter.format(finalPrice),
      formattedOriginalPrice: currencyFormatter.format(price),
      discountPercent,
      hasDiscount: discountPercent > 0,
      discountLabel: discountPercent > 0 ? `${String(discountPercent).replace(/\.0$/, '')}% OFF` : '',
      highlightLabel: String(item.highlight_label || '').trim(),
      dimensions,
      category,
      status,
      statusLabel: STATUS_LABELS[status],
      isSelectable: status !== 'sold',
      images,
    });
  }

  const normalizedConfig = {
    ...config,
    whatsappNumber,
  };

  const catalogPayload = {
    generatedAt: new Date().toISOString(),
    categories: Array.from(categories),
    statuses: Object.entries(STATUS_LABELS).map(([value, label]) => ({ value, label })),
    items: catalogItems,
  };

  await Promise.all([
    fs.writeFile(path.join(generatedDataDir, 'items.json'), JSON.stringify(catalogPayload, null, 2)),
    fs.writeFile(path.join(generatedDataDir, 'config.json'), JSON.stringify(normalizedConfig, null, 2)),
    fs.writeFile(path.join(generatedDataDir, 'items.csv'), csvText),
  ]);
}

buildCatalog().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
