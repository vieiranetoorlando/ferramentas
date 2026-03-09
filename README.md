# UTILIDADES

Base desktop pragmatica para reunir varias ferramentas locais em um unico app.

## Arquitetura

O projeto usa uma estrutura simples de workspaces:

- `apps/desktop`: aplicacao Electron com `main`, `preload` e renderer React.
- `tools/audio-transcriber`: primeira ferramenta implementada, com UI e logica de transcricao isoladas.
- `packages/shared`: contratos pequenos e tipos compartilhados entre app e ferramentas.
- `docs`: espaco para documentacao complementar quando fizer sentido.

Hoje so existe a ferramenta de transcricao de audio, mas a base ja permite adicionar novas ferramentas sem refazer a aplicacao.

## Como rodar

Pre-requisitos:

- Node.js 20+
- Python 3.11+

Instalacao:

```bash
npm install
npm run setup:transcriber
```

Desenvolvimento:

```bash
npm run dev
```

Se o Electron da sua maquina estiver configurado com `ELECTRON_RUN_AS_NODE=1`, os scripts limpam essa variavel automaticamente.

## Build

Para gerar o build local validado do app:

```bash
npm run build
```

Esse comando gera os bundles de `main`, `preload` e `renderer` em `apps/desktop/out`.

Se quiser gerar o app empacotado sem instalador:

```bash
npm run package
```

Se quiser tentar gerar instalador completo:

```bash
npm run dist
```

`npm run package` e `npm run dist` usam `electron-builder`. Em alguns ambientes Windows, o empacotamento pode exigir privilegio extra para extracao de dependencias auxiliares do builder.

## Onde adicionar novas ferramentas

Crie uma nova pasta em `tools/`, por exemplo:

```text
tools/image-background-remover
```

Cada ferramenta nova deve expor:

- a definicao da ferramenta para o renderer
- a UI React da ferramenta
- a logica Node se precisar acessar arquivos, processamento pesado ou binarios locais

Depois, registre a ferramenta em `apps/desktop/src/renderer/src/tools/registry.ts`.

## Onde trocar o mecanismo de transcricao

Os pontos de troca ficam em:

- `tools/audio-transcriber/src/node/transcription/engine.ts`
- `tools/audio-transcriber/src/node/transcription/python-worker.ts`
- `tools/audio-transcriber/python/worker.py`
- `tools/audio-transcriber/src/node/transcription/domain-corrections.ts`

`engine.ts` encapsula a chamada principal. `python-worker.ts` mantem um processo Python persistente para nao recarregar modelo a cada arquivo. `worker.py` usa `faster-whisper`. `domain-corrections.ts` concentra correcoes leves de dominio.

## Decisoes principais

- `ffmpeg-static` + `fluent-ffmpeg` para normalizacao dos audios, com foco em `.ogg` do WhatsApp.
- `faster-whisper` como backend principal de ASR.
- worker Python persistente para manter o modelo aquecido entre arquivos da fila.
- perfis `Rapida`, `Equilibrada` e `Maxima` para equilibrar tempo e qualidade.
- download automatico dos modelos via Hugging Face no cache local do usuario.
- fila sequencial por arquivo para manter previsibilidade, feedback claro e tratamento de erro individual.
- IPC restrito por `preload`, sem expor APIs soltas no renderer.

## Observacao sobre o motor local

Na primeira transcricao de cada perfil, o `faster-whisper` pode baixar o modelo correspondente.

No Windows, o cache tende a ficar em:

```text
%LOCALAPPDATA%\UTILIDADES\models\faster-whisper
```

Se precisar reinstalar o backend Python:

```bash
npm run setup:transcriber
```
