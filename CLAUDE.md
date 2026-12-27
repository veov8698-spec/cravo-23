# CLAUDE.md — Facial ASMR (CRAVOS-23)

> **SEMPRE LER ANTES DE MEXER NO CÓDIGO:**
> 1. Leia `PROJECT_CONTEXT.md` (neste repo) — **nunca** leia todos os arquivos `.js` de uma vez.
> 2. Cérebro completo no Obsidian: `C:\Users\lexke\OneDrive\Documentos\Obsidian Vault\Facial ASMR\06_Sempre_Ler_IA\00_LEIA_PRIMEIRO_IA.md`
> 3. Mapa exato de linhas (evita ler `main.js` de 161 KB inteiro): `C:\Users\lexke\OneDrive\Documentos\Obsidian Vault\Facial ASMR\01_Arquitetura_e_Codigo\Mapa_Arquivos_e_Linhas.md`

## Regras Fixas (`/tokenleak` + `/recursive-context-pruning-token-budgeting`)
- **Idioma:** responder sempre em **Português (Brasil)**, direto ao ponto, sem enrolação.
- **Locate, then read:** busque função/linha (`Select-String` / `rg -n`) antes de abrir qualquer arquivo grande (`main.js` = 161 KB, `skin.js` = 42 KB). Leia apenas a faixa necessária.
- **Edições cirúrgicas:** nunca reescreva arquivo inteiro nem cole blocos longos já salvos.
- **Nunca degradar `ultra` (PC):** toda otimização mobile fica atrás de flags `BOOT` / `Q` em `public/js/device.js`.
- **`skin.js` seguro:** preserve todas as strings alvo de `sw()` nos 4 perfis (`ultra`, `alta`, `media`, `baixa`/`leanSkin`).
- **Sincronia obrigatória:** edite em `public/` → copie para `dist/` → rode `node --check`.
- **Atualizar memória:** ao encerrar uma mudança, atualize `PROJECT_CONTEXT.md` e somente a nota afetada no Obsidian (`Facial ASMR/`).

## Comandos Rápidos (Windows PowerShell 5.1 — usar `;`, nunca `&&`)
```powershell
# Validar e sincronizar arquivo editado
Copy-Item "public\js\ARQUIVO.js" "dist\js\ARQUIVO.js" -Force
node --check "public\js\ARQUIVO.js"; node --check "dist\js\ARQUIVO.js"

# Push GitHub (sem travar no GCM)
$env:GIT_TERMINAL_PROMPT='0'; $env:GCM_INTERACTIVE='never'
git -c http.version=HTTP/1.1 -c http.lowSpeedLimit=1000 -c http.lowSpeedTime=12 push -4 origin main

# Deploy produção Vercel (https://cravo-23.vercel.app)
vercel deploy --prod --yes
```
