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

Feito em React + TypeScript + Vite. Abas: Caixa, Produtos, Finanças, Agenda e Mapa.

```bash
npm install
```

```bash
npm run dev
```

Abre em http://127.0.0.1:5173. Em tela larga vira o layout de computador; em tela estreita, o de celular.

- `src/store.ts`: todos os dados (produtos, vendas, movimentos de estoque). Hoje grava no próprio aparelho (localStorage). A troca para o Firebase acontece só nesse arquivo.
- `src/format.ts`: dinheiro (sempre em centavos), datas e a agenda (locais marcados por dia; dia fixo da semana é opcional).
- `src/screens/`: uma tela por arquivo.

### Demonstração

`npm run demo` abre o app em http://localhost:5190 com os dados fictícios de `demo/dados.json`, sem conta e sem sincronizar. As datas acompanham o dia: as vendas de hoje aparecem hoje e as feiras de sábado e domingo continuam no sábado e no domingo (`demo/abrir.js`). O que for mexido ali fica só no navegador e vale até o fim do dia; no dia seguinte a demonstração recomeça dos dados originais, e http://localhost:5190/?zerar volta aos dados originais. Mapa e fotos precisam de internet.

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

A versão fica em `package.json` (o Tauri lê de lá). No computador o app se atualiza sozinho: ao abrir, consulta `latest.json` da última release em `github.com/brendo-garagem/giro/releases`, baixa o instalador, confere a assinatura, instala e reabre. No Linux o sistema mostra uma janela pedindo a senha do computador, porque o `.deb` é instalado para todos os usuários. No Android o app mostra um aviso com o botão "Baixar" e a pessoa confirma o instalador, porque o Android não permite instalar em silêncio fora da loja.

Para lançar uma versão: subir o número em `package.json` e `src-tauri/Cargo.toml`, enviar o código e rodar `scripts/release.sh "o que mudou"`. O roteiro compila `Giro_<versão>_amd64.deb` e `Giro_<versão>_arm64.apk`, gera o `latest.json` e cria a release `v<versão>`. Ele precisa da chave de assinatura em `~/.tauri/giro-atualizacao.key`, que fica fora do repositório: sem ela, os apps instalados recusam a atualização. O `.apk` é assinado com `~/.tauri/giro-android.jks` (senha em `~/.tauri/giro-android.senha`), também fora do repositório. Guarde uma cópia dos três arquivos em lugar seguro.

A pasta `src-tauri/gen/android` é gerada e não vai para o Git. O que é do Giro nela (ícone, `MainActivity.kt`, acesso à câmera) fica em `src-tauri/icons/android` e `src-tauri/android`, e `scripts/android.sh` copia antes de compilar; o roteiro de publicação já chama esse script.

### Falta

- [x] Instalador Linux (.deb): `npm run deb`
- [x] Projeto Firebase criado e ligado
- [x] Mapa das feiras (aba Mapa; lugares em `users/{uid}/places`)
- [x] Instalador Android (.apk, só arm64)
- [x] Chave de assinatura definitiva do Android, usada a partir da 0.1.9 (quem tinha versão anterior precisa desinstalar e instalar uma vez)
- [ ] Instalador Windows (.exe)
- [x] Repositório público: github.com/brendo-garagem/giro
- [x] Aviso de versão nova dentro do app, a partir das releases do GitHub
