# Facial ASMR: continuidade do projeto

## Estrutura
- `index.html`: interface e CSS. Carrega o jogo por um script pequeno (o Vite não empacota o jogo).
- `public/js/`: código do jogo (Three.js r180, sem framework). `public/assets/`: modelo e texturas (intactos).
- `tools/bench.mjs`: medição antes/depois. `src/`: sobra do template React, não é usada.
- `npm run build` gera a **pasta** `dist/`. Publique a pasta inteira, não só o `index.html`.
- Histórico: o primeiro commit do git é o jogo original.

## Feito
- Perfis Baixo, Médio, Alto e Ultra (`public/js/device.js`). Alto = valores antigos do celular; Ultra = antigos do computador.
- Resolução dinâmica corrigida (`public/js/perf.js`): antes só voltava a subir com quadro < 13 ms, impossível a 60 Hz.
- Celular: limite de 60 qps; 30 qps no menu, em janelas ou parado.
- Rosto desenhado antes do fundo; shaders pré-compilados; fonte sem bloquear; módulos pré-carregados.
- Memória: só a pele atual e a próxima ficam na GPU; materiais reaproveitados.
- Cartão "Próximo" removido (o botão "Próximo rosto" da avaliação continua).
- Toque: indicador a distância fixa na tela e acima do painel; passo fino no zoom; ferramenta presa ao ponto da pele
  ao aproximar; toque curto leva a ferramenta; giro, teclado e ímã de mira proporcionais ao zoom.
- `?perf` mostra o painel de desempenho; `?q=baixa|media|alta|ultra` força um perfil.

## Medições (Chromium sem GPU, por software)
| Item | Original | Atual |
|---|---|---|
| Celular, tempo por quadro, perfil equivalente | 5,56 a 6,13 s | 5,57 s (sem diferença além do ruído) |
| Celular, perfil Baixo | não existia | 3,94 s |
| Computador, Ultra | 17,3 s | 16,8 s (ruído) |
| Texturas na GPU após 6 trocas de pessoa | 24 | 18 |
| Toque curto na pele: erro de posição | 61 px | 1 px |
| Ponta até o indicador, zoom 57 / 30 / 16 | 152 / 206 / 339 px | 96 px |
| Arraste de 60 px gira a cabeça (zoom 16, toque) | 0,372 | 0,113 |

No Ultra, a captura de computador saiu idêntica pixel a pixel à original.

## Otimização para celular fraco (flags em `public/js/device.js`, lidos de `BOOT` na abertura)
- `baixa`: desenho direto na tela (sem foco, AO, brilho e alvos HalfFloat), lupa desligada de fábrica, sombra 512 com PCF bilinear.
- `baixa`/`media`: LOD da pele só onde não há lesão, sombra com malha base, pano/cama/touca decimados, menos segmentos e fios de barba,
  ruído por textura, menos leituras no shader, água/sangue em 8 bits; `media` usa R11F na cena.
- `ultra`: nenhum flag (mesmo shader e mesmas malhas). `alta`: só mudanças sem efeito visual.
- Medição por perfil (triângulos por objeto, memória de GPU, capturas): `node tools/audit.mjs dist saida [perfis] [rosto]`.
- Os perfis reduzidos só valem após reabrir o jogo quando a qualidade é trocada nos ajustes.

## Fluidez em GPU de entrada (Adreno 610)
- `baixa`: pele, touca e tecidos em MeshLambert com luz própria e ambiente por SH (sem MeshPhysical/PMREM); ultra, alta e média renderizam igual a antes.
- Celulares: ícones por `readRenderTargetPixelsAsync`, só com o jogo parado, guardados em `localStorage` (mude `facial.ic1`/`facial.sw1` se o desenho das ferramentas mudar).
- `baixa`: sombra só é redesenhada quando algo que projeta sombra muda (`shadowDirty` em `main.js`).
- Resolução dinâmica em celular: 1,00 → 0,80 → 0,65 → 0,55, também com perfil escolhido à mão.
- `?perf` mostra tempo por seção (cena, sombra, paint, ícone) e a causa provável dos últimos picos.
- Medição antes/depois: `node tools/perfsplit.mjs dist saida [perfis]`.

## Testado e descartado
Dividir a pele em blocos para corte fora de vista: não acelerou e levou os draw calls de 38 para 131–203.

## Pendências
- Testar em Android e iPhone reais com `?perf` (nada foi testado em aparelho, Safari ou Edge).
- O custo principal continua no shader da pele e nas sombras; a lupa redesenha a cena.
- A textura de expressões (HalfFloat) é o maior item de memória de GPU que resta.
- O modelo em base64 (`heads.js`, 4,4 MB) pesa no carregamento; o tamanho do download não mudou.
- `HeadModel` é montado em etapas na thread principal; a compilação de shaders ainda trava o início em GPUs sem compilação paralela.
- Não testados: tutorial, loja, todas as ferramentas uma a uma e sessões longas.
- WebGPU e KTX2 não adotados: exigiriam reescrever os shaders GLSL e incluir um transcodificador.
