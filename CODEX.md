# CODEX.md

Guia operacional deste projeto para trabalhar apenas com o GitHub novo:

- Conta: `pepucci`
- Repositório: `pepucci/apto132A-vende-tudo`
- Site: `https://pepucci.github.io/apto132A-vende-tudo/`

## 1) Ambiente local de administracao

Este projeto usa `.env` local (na raiz) para credenciais e parametros operacionais.

Carregar variaveis no shell atual:

```bash
cd /home/ppucci/catalogo-casa-whatsapp
set -a
source .env
set +a
```

Validar login e alvo:

```bash
gh api user --jq '.login'
gh repo view "$GH_OWNER/$GH_REPO" --json name,url,defaultBranchRef
```

## 2) Fluxo padrao de manutencao

1. Editar itens em `data/items.csv`.
2. Adicionar/trocar imagens em `images/`.
3. Rodar build local:

```bash
npm run build
```

4. Revisar no `dist/` e no `npm run dev` se necessario.
5. Subir para o repo novo:

```bash
git add .
git commit -m "Atualiza catalogo"
git push pepucci main
```

## 3) Deploy / GitHub Pages

- Workflow: `.github/workflows/deploy.yml`
- Trigger automatico: push na branch `main`
- Trigger manual:

```bash
gh workflow run deploy.yml --repo "$GH_OWNER/$GH_REPO"
```

Acompanhar execucao:

```bash
gh run list --repo "$GH_OWNER/$GH_REPO" --limit 5
gh run watch <RUN_ID> --repo "$GH_OWNER/$GH_REPO" --exit-status
```

## 4) Inclusao de itens (padrao atual)

CSV atual usa cabecalho:

```csv
id,title,description,price,discount_percent,highlight_label,dimensions,category,status,images
```

Regras:

- `price`: preco base.
- `discount_percent`: opcional (ex.: `10`).
- `highlight_label`: opcional para pill de destaque (ex.: `garantia ate 02/10/2031`).
- `status`: `available`, `reserved` ou `sold`.
- `images`: lista com `|` quando houver mais de uma imagem.

Exemplo:

```csv
cadeira-herman-miller-embody,"Herman Miller Embody Graphite Black Completa","Descricao do item...",8500,10,"garantia ate 02/10/2031","74 x 75 x 109 cm",Escritorio,available,"embody-1.png|embody-2.png"
```

## 5) Observacao de seguranca

- `.env` e segredos devem ficar locais e fora do controle de versao.
- Rotacionar token se houver exposicao acidental.
