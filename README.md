# Catálogo da Casa via WhatsApp

Site estático mobile-first para anunciar itens usados da casa. Não existe checkout, login ou backend: o catálogo é gerado a partir de `data/items.csv` e das imagens em `images/`, e o interesse é enviado por WhatsApp.

## Stack

- Vite
- HTML, CSS e JavaScript puro
- GitHub Pages
- GitHub Actions para deploy automático

## Estrutura

```text
.
├── .github/workflows/deploy.yml
├── data/
│   ├── config.json
│   └── items.csv
├── images/
├── scripts/
├── src/
├── dist/                # gerado por npm run build
└── vite.config.js
```

## Como editar o CSV

O catálogo nasce de `data/items.csv`.

Cabeçalho obrigatório:

```csv
id,title,description,price,discount_percent,highlight_label,dimensions,category,status,images
```

Campos:

- `id`: identificador único do item. Use letras minúsculas, números e hífen.
- `title`: nome que aparece no card.
- `description`: descrição curta.
- `price`: valor numérico. O site formata automaticamente em BRL.
- `discount_percent`: desconto opcional em percentual. Exemplo: `10` para 10% OFF.
- `highlight_label`: destaque opcional para uma pill informativa. Exemplo: `12 anos de garantia`.
- `dimensions`: medidas ou observação breve.
- `category`: categoria usada nos filtros.
- `status`: `available`, `reserved` ou `sold`.
- `images`: um ou mais arquivos de `images/`, separados por `|`.

Exemplo:

```csv
id,title,description,price,discount_percent,highlight_label,dimensions,category,status,images
sofa-01,Sofá cinza,Sofá 3 lugares em bom estado,1200,,,"220 x 90 x 85 cm",Móveis,available,"sofa-01-1.jpg|sofa-01-2.jpg"
mesa-01,Mesa de jantar,Mesa de jantar com 6 lugares,900,15,,"160 x 90 x 75 cm",Móveis,available,"mesa-01-1.jpg|mesa-01-2.jpg"
cadeira-01,Cadeira premium,Cadeira em ótimo estado,6500,,12 anos de garantia,"68 x 42,54 x 104 cm",Escritório,available,"cadeira-01.jpg"
```

Regras visuais aplicadas automaticamente:

- `reserved`: overlay `Reservado`
- `sold`: overlay `Vendido` e card desabilitado
- múltiplas imagens: carrossel simples com swipe no mobile
- `discount_percent`: mostra pill chamativa de desconto, preço antigo riscado e preço final calculado
- `highlight_label`: mostra uma pill informativa para diferenciais como garantia, combo ou item premium

## Como adicionar imagens

1. Coloque os arquivos dentro de `images/`.
2. Use exatamente o mesmo nome do arquivo na coluna `images` do CSV.
3. Você pode usar JPG, PNG, WebP, SVG e formatos compatíveis com `sharp`.
4. No build, o projeto gera:
   - cópia do arquivo original
   - versão otimizada em WebP
   - thumbnail JPG
   - thumbnail WebP

Se algum arquivo listado no CSV não existir, o build falha de propósito para evitar catálogo quebrado.

## Configuração do WhatsApp

Edite `data/config.json`:

```json
{
  "whatsappNumber": "5511999999999",
  "whatsappMessageIntro": "Olá! Tenho interesse nestes itens:",
  "whatsappMessageOutro": "Ainda estão disponíveis?"
}
```

Regras:

- Use o número com DDI e DDD.
- Pode incluir `+`, espaços ou parênteses; o build limpa isso automaticamente.
- O link `wa.me` é montado sozinho.

Mensagem gerada:

```text
Olá! Tenho interesse nestes itens:
- Sofá cinza — R$ 1.200,00
- Mesa de jantar — R$ 900,00

Ainda estão disponíveis?
```

## Rodar localmente

```bash
npm install
npm run dev
```

Abra a URL mostrada pelo Vite.

Observação: `npm run dev` roda uma etapa de sincronização antes de subir o servidor. Se você alterar CSV, `config.json` ou imagens, reinicie o comando para regenerar os arquivos públicos.

## Fazer build

```bash
npm run build
```

Saída:

- `dist/` com HTML, CSS, JS, `data/` e `images/`

## Publicar no GitHub Pages

1. Suba o projeto para a branch `main`.
2. Em `Settings > Pages`, confirme `Source: GitHub Actions` se o GitHub ainda não tiver detectado automaticamente.
3. Cada push em `main` dispara `.github/workflows/deploy.yml`.
4. O site publicado usa a pasta `dist/` gerada no workflow.

## Deploy automático

O workflow já faz:

1. checkout do repositório
2. `npm ci`
3. `npm run build`
4. upload do artefato do `dist`
5. deploy no GitHub Pages

## Fotos de exemplo

- O projeto já inclui fotos de estoque locais para demonstrar o catálogo.
- As origens estão documentadas em `PHOTO_CREDITS.md`.
- Para uso real, troque essas imagens pelas fotos reais dos itens.

## Scripts

```bash
npm run dev
npm run build
npm run preview
npm run sync
```

## Manutenção simples

Fluxo normal para atualizar o catálogo:

1. editar `data/items.csv`
2. adicionar, remover ou trocar imagens em `images/`
3. ajustar `data/config.json` se necessário
4. rodar `npm run build`
5. commitar e dar push na `main`
