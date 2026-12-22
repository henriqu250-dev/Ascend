# RPG, Etapa 2: missões secundárias, NPCs e diálogos

Feita em 22/12/2026 no ramo `jogo/progressao`. Só local.

## Como funciona

- **Quem oferece:** 10 moradores recortados da prancha oficial de 21/12, na vila oficial. A arte só ganhou transparência (`tools/arte/npcs.py` confere o recorte contra a prancha).
- **Quando:** a partir do nível 2, ao abrir o Jogo, no máximo uma oferta por dia e nenhuma enquanto outra estiver em andamento. Enquanto a conversa está aberta, o combate não está na tela; a barra de abas segue livre e voltar ao Jogo retoma a conversa.
- **Conversa:** cada fala é um balão com a ponta no morador, que não sai do lugar nem muda de tamanho até o fim. Um toque completa a fala, outro segue; depois vem o pedido com objetivo, prazo e recompensa. As respostas do jogador (Aceitar, Recusar, Continuar) ficam fora do balão.
- **Enquadramento:** em pé, o balão fica acima da cabeça, sobre os morros; deitado, ao lado do rosto, sobre o calçamento vazio, com a fonte, a loja e o quadro de missões à vista.
- **Concluir:** na tela Missões (atalho no combate e linha em Evolução), com confirmação. A recompensa aparece na cena e o app volta ao Jogo.
- **Estados:** disponível, apresentada, aceita, concluída, recusada. "Prazo encerrado" é calculado pela data. Recusar ou deixar vencer não custa nada.

## Conteúdo e valores

Tudo em `src/domain/game/missoes-lista.ts`: textos, personagem, prazo, nível mínimo, intervalo e recompensa. **Valores iniciais, aguardando a aprovação de Henrique:** 10 XP sem moeda ou 15 XP e 1 moeda; início no nível 2 (agachamentos no 5); a mesma missão só volta 7 dias depois de concluída (água, 3).

O sorteio tira o que já foi concluído dentro do intervalo, as últimas três oferecidas (se sobrar outra) e o que parecer com uma tarefa ativa da Rotina (palavras em `similar`).

## Regras da recompensa

- O XP entra no nível e em um atributo, no dia lógico da confirmação. Não é inimigo da onda: não muda o dia perfeito nem a queda.
- A chave do prêmio é a da oferta (`missao:<dia>`); concluir é uma transação só, então dois toques ou duas abas pagam uma vez.
- O registro guarda uma cópia do pedido e da recompensa: mudar a lista não muda o que já foi oferecido ou pago.
- Banco v13: store `missions`, no backup. Backups antigos continuam válidos.

## Limitações

- Cada morador tem uma pose oficial só, com 150 a 187 px de altura: não pisca, não acena e fica um pouco suave quando ampliado. A entrada é um aparecer da cena. Movimento de verdade depende de novas poses.
- Não há ícones oficiais de XP e moeda no estilo cartoon: a recompensa usa texto.
- A conclusão é pela palavra do usuário; o app não confere a atividade.
- O combate continua em pixel art até a etapa dele.
