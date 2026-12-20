# Identidade do Giro

## Nome

**Giro** junta três giros: o do torno, onde a peça nasce; o do fim de semana, sábado no Glicério e domingo na Glória; e o do estoque, que vai para a feira, vende e volta. O app fala com a voz de quem vende.

Slogan provisório: "Vendeu? Tá no giro."

## Logotipo

- A palavra `giro` em minúsculas, sem símbolo à parte.
- Fonte: Bricolage Grotesque, peso 800, espaçamento entre letras -0,04em.
- Versões: cobalto sobre creme (principal) e creme sobre cobalto.
- Ícone do app: a letra `g` em creme sobre quadrado arredondado cobalto.

## Direção visual: Azulejo vivo

Escolhida em 19/12/2026, depois de o Brendo rejeitar o terracota e o verde-azulejo por falta de textura e vibração.

- **Padrão de azulejo** desenhado (quadrifólio, losango e círculos) em três intensidades: bem leve no fundo da tela (6%), um pouco mais forte atrás das fotos dos produtos (10%) e em branco a 13% sobre os blocos cobalto.
- **Grão** de papel ou argila por cima de toda a tela, em 16%, para tirar o aspecto de plástico.
- **Botões amarelo-gema com relevo**: sombra dura de 3 a 5 px em gema escura, como uma peça esmaltada.
- **Navegação em pílula marinho**, com a aba ativa em gema.

## Cores

| Papel | Nome | Hex |
|---|---|---|
| Marca, total do dia, Pix, sábado no Glicério | Cobalto | `#1E47C9` |
| Navegação, lateral do computador | Marinho | `#12307F` |
| Ações (Cobrar, +, Salvar), destaques, domingo na Glória | Gema | `#FFC21A` |
| Relevo dos botões gema | Gema escura | `#C98F00` |
| Fundo claro de cobalto (troco, contador) | Cobalto claro | `#DDE5FB` |
| Estoque baixo (texto / fundo) | Laranja-queimado | `#C2410C` / `#FFE4D6` |
| Fundo | Creme | `#F6F0E4` |
| Texto, Cartão | Tinta | `#1B1A17` |
| Superfície (cards) | Branco | `#FFFFFF` |

Texto sobre gema é sempre tinta, nunca branco. O vermelho `#D64545` aparece só no desenho das peças (corações, casinhas), nunca na interface. Ponto "ao vivo" em verde `#16A34A`.

## Tipografia

- Títulos e números grandes: Bricolage Grotesque (800).
- Textos, rótulos e números de tabela: Inter (400, 500, 600, 700).
- As duas são gratuitas (Google Fonts) e funcionam igual em Windows, Linux e Android.

## Tokens (CSS)

```css
:root {
  --giro-cobalto: #1E47C9;
  --giro-marinho: #12307F;
  --giro-gema: #FFC21A;
  --giro-gema-escura: #C98F00;
  --giro-cobalto-claro: #DDE5FB;
  --giro-alerta: #C2410C;
  --giro-alerta-claro: #FFE4D6;
  --giro-creme: #F6F0E4;
  --giro-tinta: #1B1A17;
  --giro-branco: #FFFFFF;
  --giro-fonte-titulo: "Bricolage Grotesque", system-ui, sans-serif;
  --giro-fonte-texto: "Inter", system-ui, sans-serif;
}
```
