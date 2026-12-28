# PROJECT_CONTEXT.md — Facial ASMR (CRAVOS 23)

> **Leia apenas este arquivo no início de qualquer chat** para ter o estado completo do projeto sem precisar reler o histórico da conversa. Atualize-o sempre que mudar arquitetura, URLs ou features.

## 1. Ambiente, Repositório e Deploy
- **Pasta local ativa:** `C:\Users\lexke\Downloads\CRAVOS-23`
- **Cérebro Obsidian conectado:** `C:\Users\lexke\OneDrive\Documentos\Obsidian Vault\Facial ASMR\` (comece por `06_Sempre_Ler_IA\00_LEIA_PRIMEIRO_IA.md` e `01_Arquitetura_e_Codigo\Mapa_Arquivos_e_Linhas.md`)
- **Instruções automáticas de IA:** `CLAUDE.md` na raiz do repositório
- **Build estático:** `public/` (fonte editável) → copiar/sincronizar para `dist/` (ou `npm run build` via Vite).
- **GitHub:** `https://github.com/veov8698-spec/cravo-23` (branch `main`, user `kelvinlex` / `llexkelvin10@gmail.com`).
- **Vercel (produção pública):** `https://cravo-23.vercel.app` (projeto `veov8698-5582s-projects/cravo-23`, CLI autenticada).
- **Deploy rápido:**
  1. Validar sintaxe: `node --check public/js/<arquivo>.js`
  2. Sincronizar `public/` → `dist/`
  3. `git add ... && git commit -m "..." && git push origin main`
  4. `vercel deploy --prod --yes`
- **Testes úteis:** `?perf` (overlay de FPS/CPU/cena/sombra/paint/ícone), `?q=baixa|media|alta|ultra`.

## 2. Arquitetura (Three.js r180, WebGL2, sem framework)
- `index.html` — UI/CSS, HUD, menu, indicador `#tgrip`, carrega `./js/main.js` por modulepreload.
- `public/js/device.js` — Perfis `baixa`, `media`, `alta`, `ultra` (`PROFILES`, `Q`, `BOOT`), detecção de GPU/touch.
- `public/js/perf.js` — Governador de resolução dinâmica (`1.00 → 0.80 → 0.65 → 0.55`), profiler por seção (`?perf`).
- `public/js/main.js` — Loop principal, câmera, toque (`tTool`, `#tgrip`, pan reto com 2 dedos), ferramentas, bacia, `splat`/`stepSplat`, `exude`, carregamento de texturas.
- `public/js/skin.js` — Shader da pele (`fullSkin` em `ultra/alta/media`, `leanSkin` em `baixa`), estilos de cravos (`bhKind`), sangue e pus com texturas Nano Banana (`uPusT`, `uBloodT`).
- `public/js/scene.js` — Estúdio, luzes, sombras PCSS/PCF, bacia (`buildBowl`), `Post` (DOF/AO/final/`initLite`), `Liquid` (heightfield + sangue + fluxo `.b` dos respingos na câmera).
- `public/js/matter.js` — Física Verlet de fios/cravos (`stick` com balanço gravitacional), gotas de sangue e pus (`this.D`), água e espuma.
- `public/js/lesions.js` — Geração procedural de 11 tipos de lesões (grade espacial + textura de dados).
- `public/js/tools.js` — Definição das ferramentas (raios `ringR` reais para o indicador circular).
- `public/js/head.js`, `paint.js`, `soft.js`, `toolfx.js`, `skins.js`, `menu.js`, `guide.js`, `home.js`, `review.js`, `audio.js`.
- `public/assets/` — Malhas base64 (`heads.js`, `topo.js`, `cloth.js`), peles/thumbs, `detail.jpg`, `micro.jpg`, `relief.jpg`, `zones.png`, **`pus_tex.jpg`** e **`blood_tex.jpg`** (geradas com Nano Banana, 512×512 seamless).

## 3. Alterações e Recursos Já Implementados
1. **Lupa (`#lens`):** sincronização corrigida em `placeLens()` + `draw()` para nunca ficar sem zoom ao sair do menu.
2. **Indicador circular dos extratores:** `ringR` ajustado ao raio exato da argola (`ringx`, `ringm`, `ring`, `loop`, `precision`).
3. **Ponta fina (`lancet`):** abertura suave animada (`openHole` / `opening`, ~0,95s) em vez de abrir instantaneamente.
4. **Cravos saindo e ferramentas estáveis:** em `'grow'`, `poreH(l)` posiciona `s.base` dentro do centro exato do buraco (incluindo crateras e abertura `l.hole`), `extrude()` empurra o pescoço (`dist <= 1`) reto pelo eixo `s.n` antes de curvar/enrolar e protege a saída do poro contra `con.push`; em `useTool()`, extratores de argola (`ringR`) só espremem lesões dentro do aro (sem estourar poros laterais fora do aro); ao espremer, `pressL` trava o extrator no centro do cravo (sem pular para o vizinho ao terminar, sem `uPressV` lateral, `uPinA=1`, `clearPose`/`hdA`/`tlA` congelados, hover baixo sem paralaxe, `#ring` projetado de `tp` e zona morta maior no toque). Em `'stick'`, preserva a curvatura (`a.k`) e solta fácil na pele.
5. **Controles mobile:** pan reto com 2 dedos + zoom por pinça; ferramenta permanece visível e controlada pelo indicador `#tgrip` no cabo.
6. **Otimização mobile (Adreno 610):** `baixa` usa `MeshLambertMaterial` + SH (`leanSkin`), desenho direto na tela (`fx: false`), sombra `512` por `shadowDirty`, ícones assíncronos em cache (`localStorage`), LOD preservando lesões, lupa desligada de fábrica. **`ultra` (PC) 100% intacto.**
7. **Cravos realistas (`skin.js` → `bhKind`):** 3 estilos procedurais no shader sem custo extra de malha (1: bolinha escura saliente + sulco; 2: núcleo preto brilhante + anel âmbar + halo claro; 3: cratera com tampão marrom granuloso + linhas radiais).
8. **Água da bacia (`main.js` + `scene.js`):** rastreia cor real acumulada dos cravos/espinhas (`extTint`/`waterC`) e suja a água com turbidez e partículas escuras em suspensão.
9. **Respingos de pus na câmera e líquidos escorrendo (`Nano Banana`):**
   - `pus_tex.jpg` e `blood_tex.jpg` (512×512) aplicadas em `post.fin` (câmera) e `skin.js` via `vSU` (sem esticamento planar nas laterais do rosto; sangue com transição suave Beer-Lambert e `mSmear` sem linhas de risco).
   - `Liquid` grava fluxo vertical no canal `.b`; `stepSplat()` faz wobble elástico no impacto, deformação/sag gravitacional contínuo e gotas pulsantes que arrastam a textura de pus para baixo com micro-relevo normal e veias de sangue.
   - `exude()` + `matter.js`: pus e sangue mais brilhantes/realistas, escorrendo e deformando suavemente no relevo da pele até secar.

10. **Desempenho Android (27/12/2026)** — `BOOT.mobile` ativa caixas de interseção por blocos na malha, buffer compartilhado da boca, envios parciais de instâncias e 35 ícones padrão em `assets/tools-mobile.png`. No perfil Baixa, `surface.js` guarda cor, relevo e parâmetros em UV e atualiza os triângulos atingidos por `les.write`. Manter os trechos GLSL usados pelo cache ao editar `skin.js`. No RMX3890 (Adreno 610, Chrome, 449 lesões, 297×558), extração de teste de 3,30 para 29,30 FPS. Ultra com capturas idênticas em dois zooms no PC. Resultados e limites em [[Perfis_GPU_e_60fps_Mobile]].

## 4. Regras Fixas do Projeto
- **Responder sempre em Português (Brasil).**
- **Nunca degradar o perfil `ultra` (PC).** Toda otimização mobile fica atrás de flags `BOOT` / `Q` em `device.js`.
- **Sempre manter `public/` e `dist/` sincronizados** e rodar `node --check` em todos os JS editados antes de fazer push/deploy.
- **Usar modo enxuto (`tokenleak`)**: localizar linhas antes de ler, editar cirurgicamente, atualizar este `PROJECT_CONTEXT.md` ao concluir novas mudanças.

## Controles de toque e acabamento

O indicador sobre o cabo tem botões separados para mover e pressionar. O perfil Baixa suaviza a sombra na pele usando a amostra já calculada. Os efeitos procedurais de contato, metal, extração e respingos foram ajustados em audio.js. A interface reaproveita as 35 miniaturas padrão.
O perfil Baixa usa a oclusão e a iluminação da pele no lugar das sombras projetadas. Média e Alta antecipam a atualização do mapa quando o rosto gira.
O estouro de pus usa um jato branco projetado do poro até a lente em 85 ms e um som de pressão sincronizado. audio.js reduz a sobreposição, a compressão de volume e a repetição de comandos de áudio nos loops.
Na qualidade Baixa, menuIdle() em main.js pausa o desenho 3D no menu após a transição. Para prévia USB, servir dist/ diretamente na raiz.

### Palco compacto, bacia ao lado do pescoço e fade suave do cenário no zoom (27/12/2026)
- `scene.js` (`STAGE`, `STAGE_BG = 0xa8b2ba`): removida a parede distante `bg` (210×150), cama compactada (`46×58`, ~4× menos triângulos), sombra direcional mais justa (`-19..19`, `far=52`) e shader `fabric()` (cama, travesseiro e coberta) apagando suavemente o cenário ao redor para o fundo clínico claro `#a8b2ba` (sem borda preta na tela).
- `buildBowl`: bacia movida para o lado do pescoço (`-13.6, -9.8, -3.4`, escala `0.80`, raio de clique `< 4.0`).
- `stepStage()` (`main.js`): conforme o zoom aumenta, encolhe o raio 3D `uStage.z` (`19.6 → 9.2`), aumenta `uStage.w` (`0 → 0.96`) apagando cama/travesseiro/coberta ao redor sem escurecer o rosto, encurta `cam.far` (`42..115`) e faz culling real de `ROOM.bed` e `bowl.g`.

### Trilha e aspirador facial
Em public/js/audio.js, mr.mp3 e quiet-2.mp3 (Quiet Simulation (1).mp3) alternam após o primeiro gesto, com entrada suave e pausa em segundo plano. Em public/js/main.js, Música começa em 16% (migração `cfg.v4`) e tem controle próprio. A lupa circular (`#lens`, `#b-lens`, passe `lensCam`) foi removida da interface e do render. O aspirador usa motor senoidal e ar filtrado. O efeito úmido toca apenas ao coletar material.

### Menu clínico com doutora, +64 skins, Diário/Calendário, Prêmio do Tutorial e UI limpa (27/12/2026)
- **Menu inicial (`index.html`, `public/js/home.js`, `public/js/main.js`, `public/assets/menu-doctor.svg`):** substitui o rosto 3D desfocado por ilustração clínica azul-e-branco de doutora sorrindo segurando extrator (`menu-doctor.svg`, pausando o render 3D do rosto no menu em todos os dispositivos e mantendo apenas prévia da loja e vitrine).
- **Vitrine animada da loja (`#m-show`, `public/js/rewards.js`):** card lateral rotativo a cada 3,6s exibindo skins Épicas, Lendárias e Ano Novo 2027 com clique direto para a Loja (`menu.openSkin(id)`).
- **+64 novas skins (`public/js/skins.js` → 114 skins totais):** preservados IDs `0..49` originais + 64 novos (`50..113`) com raridades (`comum`, `rara`, `epica`, `lendaria`, `evento`), 4 novos shaders animados (`pat 27..30`: fogos 2027, plasma, escama dragão iridescente, raio elétrico) e filtros de raridade na loja (`#sfilt` em `public/js/menu.js`).
- **Missões Diárias & Calendário de Login (`public/js/rewards.js`, `#daily`, `#gift`):** missão diária de login entrega 1 skin de presente ao entrar; calendário de 14 dias dá skins em dias alternados ("dia sim, dia não" — Dia 1 boas-vindas, Dias 3/5/7/9/11/13/14 skins Lendárias).
- **Prêmio permanente do Tutorial (`TUTORIAL_REWARD_SKINS = [50, 51, 52]`):** ao concluir o tutorial e sair da tela de estatísticas (`#fin`), o jogador recebe permanentemente **Ano Novo 2027**, **Safira Clínica** e **Cristal Aurora** no modal `#gift`.
- **UI/UX Gameplay mais limpa + 3 pontinhos (`#b-more`, `#side-more`):** mantém desenhos/bandeja das ferramentas (`#tray`) e recolhe os ícones superiores direitos atrás do botão `⋮` (`#b-more`), com visual HUD mais limpo.
