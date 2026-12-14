# Treino: descanso mínimo de 2 minutos (14/12/2026)

## Pedido

"Descanso de 3 min para exercícios pesados e um limite mínimo de 2 minutos de descanso para cada exercício."

Os exercícios pesados são os que o próprio Henrique já deixou com 3 min na ficha ("só os que eu coloquei"):
- supino reto com barra;
- remada cavalinho;
- agachamento hack e hack com base fechada;
- leg press;
- supino deitado articulado;
- búlgaro.

Eles já estão em 3 min nos dados dele, então não mudam. O supino inclinado está em 2 min 30 s e fica assim, porque já passa do mínimo.

## Abordagens consideradas

1. **Só ajustar o backup** (subir os valores no arquivo e mandar para importar). É rápido, mas nada impede um valor menor depois. Não atende "limite mínimo".
2. **Regra no app** (escolhida). O app não aceita menos de 2 min em lugar nenhum onde se planeja o descanso, e uma migração corrige os dados que já existem.
3. **Pesados automáticos** (os exercícios multiarticulares da biblioteca com 3 min). Foi a opção A. Ele escolheu manter só os que ele pôs.

## Regras

- **Mínimo de 120 s:**
  - vale para o descanso de cada exercício da ficha (editor e modelos prontos) e para o padrão em Ajustes;
  - o máximo continua 30 min;
  - "0 = sem descanso" deixa de existir no planejamento.
- **Exceção do bi-set:** o primeiro exercício do par pode ficar sem descanso, porque o descanso vem depois do par. A migração também não mexe nele.
- **Padrão de exercício novo:** 120 s, antes 60 s.
- **Atalhos do editor:** 2 min, 2 min 30 s, 3 min e 4 min, antes 30 s a 3 min.
- **Migração v9** (banco e backups antigos): todo descanso abaixo de 120 s sobe para 120 s.
  - Onde sobe:
    - fichas (cada exercício de cada dia);
    - última configuração usada de cada exercício, que é a base ao adicionar o exercício de novo;
    - padrão das preferências;
    - exercícios do treino em andamento.
  - Valores de 120 s ou mais ficam como estão.
- **Treinos concluídos** (histórico) não mudam: registram o que foi feito.
- **Modelo do Lyfta** (rotina pronta): os valores de origem ficam documentados como estão, e o piso de 120 s vale ao adicionar a rotina.
- **No treino**, os botões −/+ do cronômetro continuam ajustando o descanso daquela vez, e "Pular" continua existindo. O mínimo é do planejamento, não uma trava no meio da série.

## Junto

Na prévia de importar backup, as linhas da Rotina (`routineItems` e `routineChecks`) ganham nome em português.
