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

## 4. Regras Fixas do Projeto
- **Responder sempre em Português (Brasil).**
- **Nunca degradar o perfil `ultra` (PC).** Toda otimização mobile fica atrás de flags `BOOT` / `Q` em `device.js`.
- **Sempre manter `public/` e `dist/` sincronizados** e rodar `node --check` em todos os JS editados antes de fazer push/deploy.
- **Usar modo enxuto (`tokenleak`)**: localizar linhas antes de ler, editar cirurgicamente, atualizar este `PROJECT_CONTEXT.md` ao concluir novas mudanças.
