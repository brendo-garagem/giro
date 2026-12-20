# Giro

App de gestão de vendas para feiras de artesanato: produtos com foto, contagem do que foi levado, do que voltou e do que vendeu em cada feira, e agenda dos locais de venda (General Glicério aos sábados, Glória aos domingos).

Projeto pessoal.

## Plataformas e distribuição

- Windows (`.exe`), Android (`.apk`) e Linux (`.deb`).
- Banco de dados: Firebase.
- Código no GitHub pessoal, com atualização automática de todos os apps a partir das releases.

## Identidade

Resumo em [design/identidade.md](design/identidade.md). As pranchas de nome, identidade, referências e telas estão no canvas:
https://claude.ai/artifact/8w2MCmgafu4jMBePaotxTU

## Situação

- [x] Nome: Giro
- [x] Identidade visual
- [x] Desenho das telas (cópias em design/telas)
- [ ] Apps

## App (primeira versão)

Feito em React + TypeScript + Vite. As quatro abas já funcionam: Caixa, Estoque, Vendas e Agenda.

```bash
npm install
```

```bash
npm run dev
```

Abre em http://127.0.0.1:5173. Em tela larga vira o layout de computador; em tela estreita, o de celular.

- `src/store.ts`: todos os dados (produtos, vendas, movimentos de estoque). Hoje grava no próprio aparelho (localStorage). A troca para o Firebase acontece só nesse arquivo.
- `src/format.ts`: dinheiro (sempre em centavos), datas e a agenda fixa (sábado Glicério, domingo Glória).
- `src/screens/`: uma tela por arquivo.

### Sincronização (Firebase)

O código já está pronto: login por e-mail e senha, dados de cada conta em `users/{uid}/products`, `sales` e `moves` no Firestore, e funcionamento sem internet (as vendas ficam na fila e sobem quando o sinal volta). Sem o arquivo `.env`, o app funciona só no aparelho.

Já está ligado ao projeto **Giro** (`giro-9f92e`) na conta Google pessoal, plano gratuito (Spark):

- Authentication: e-mail e senha, e Google. O Google não permite login dentro da janela de um app, então o botão abre o navegador em `docs/entrar/` (publicada pelo GitHub Pages em brendo-garagem.github.io/giro/entrar/), e a página devolve o resultado para o app por um link `giro://auth`.
- Firestore: banco `(default)` em `southamerica-east1` (São Paulo), com as regras de `firestore.rules` publicadas.
- App Web "Giro"; a configuração dele está no `.env` (fora do Git; modelo em `.env.example`).
- Gemini e Google Analytics ficaram desligados no projeto.

Na primeira vez que a conta entra, o que estava guardado no aparelho sobe para a nuvem.

Limite conhecido: se dois aparelhos venderem o mesmo produto ao mesmo tempo sem internet, vale a contagem de estoque do último que sincronizar.

### Versões e atualização

A versão fica em `package.json` (o Tauri lê de lá). Ao abrir, o app consulta a última release em `github.com/brendo-garagem/giro/releases` e, se for mais nova, mostra um aviso com o botão "Baixar", que abre o instalador certo para o aparelho (.deb, .apk ou .exe). A instalação em si é confirmada pela pessoa: nem o Android nem o .deb permitem instalar em silêncio.

Para lançar uma versão: subir o número em `package.json` e `src-tauri/Cargo.toml`, gerar os instaladores com os nomes `Giro_<versão>_amd64.deb` e `Giro_<versão>_arm64.apk` e criar a release `v<versão>` com eles.

### Falta

- [x] Instalador Linux (.deb): `npm run deb`
- [x] Projeto Firebase criado e ligado
- [x] Mapa das feiras (aba Mapa; lugares em `users/{uid}/places`)
- [x] Instalador Android (.apk, só arm64, assinado com chave de teste)
- [ ] Chave de assinatura definitiva do Android (necessária antes de distribuir e para atualizar sem reinstalar)
- [ ] Instalador Windows (.exe)
- [x] Repositório público: github.com/brendo-garagem/giro
- [x] Aviso de versão nova dentro do app, a partir das releases do GitHub
