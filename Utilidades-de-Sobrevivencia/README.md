# Utilidades de Sobrevivência — Add-On para Minecraft Bedrock (v1.1.0)

Add-On completo de **Qualidade de Vida (QoL) e Sobrevivência Realista** para **Minecraft Bedrock Edition 1.21+** usando Script API estável (`@minecraft/server 1.14.0` e `@minecraft/server-ui 1.3.0`), **sem necessidade de ativar Beta APIs**.

Sem sobrescrever nenhuma entidade vanilla, modelo, animação ou `hud_screen.json` — **totalmente compatível com Actions & Stuff** e com qualquer outro add-on de mobs, itens ou biomas.

> **Download pronto para jogar:** [`UtilidadesDeSobrevivencia.mcaddon`](./UtilidadesDeSobrevivencia.mcaddon)

---

## Como Instalar
1. Baixe o arquivo [`UtilidadesDeSobrevivencia.mcaddon`](./UtilidadesDeSobrevivencia.mcaddon).
2. Abra o arquivo diretamente com o Minecraft Bedrock (clique duplo no Windows ou "Abrir com Minecraft" no Android/iOS).
3. Ao criar ou editar seu mundo, ative **Utilidades de Sobrevivência [BP]** em **Pacotes de Comportamento** e **Utilidades de Sobrevivência [RP]** em **Pacotes de Recursos**.
4. *(Opcional)* Pode ser usado junto com **Actions & Stuff** e outros Resource/Behavior Packs sem conflito.

---

## Log Completo de Funcionalidades

### 1. Itens de Iluminação na Mão Secundária (Igual ao Escudo!)
- Coloque qualquer um dos 8 itens de iluminação abaixo no **crafting do inventário (2×2)** ou na **bancada** para obter sua versão **`(Mão Secundária)`** — 1-para-1 e reversível (coloque no crafting novamente para voltar ao bloco normal!).
- Depois, basta **clicar e colocar direto no slot da mão secundária no inventário, exatamente igual ao escudo!**
- **Itens equipáveis na mão secundária:**
  - **Tocha** (`us:tocha_mao` — luz 14, apaga na água)
  - **Tocha das Almas** (`us:tocha_almas_mao` — luz 10, apaga na água)
  - **Tocha de Redstone** (`us:tocha_redstone_mao` — luz 7, apaga na água)
  - **Lanterna** (`us:lanterna_mao` — luz 15, apaga na água)
  - **Lanterna das Almas** (`us:lanterna_almas_mao` — luz 10, apaga na água)
  - **Lanterna do Mar** (`us:lanterna_mar_mao` — luz 15, **ilumina debaixo d'água**)
  - **Pedra Luminosa** (`us:pedra_luminosa_mao` — luz 15, **ilumina debaixo d'água**)
  - **Cogubrilho** (`us:cogubrilho_mao` — luz 15, **ilumina debaixo d'água**)

---

### 2. Iluminação Dinâmica Realista (Mãos + Itens no Chão + Água)
- Ilumina a área ao redor do jogador em tempo real enquanto o item estiver na **mão principal**, na **mão secundária** ou **dropado no chão** (jogue uma tocha ou lanterna em uma caverna profunda para ver o fundo!).
- **Realismo na água:** Ao entrar na água segurando ou dropando itens à base de fogo, a luz **apaga automaticamente** com som sutil de chiado (`random.fizz`) e partículas de fumaça/bolha — preservando 100% das animações do **Actions & Stuff**.
- **Itens aquáticos e bioluminescentes** continuam iluminando normalmente debaixo d'água.

| Categoria | Itens Suportados | Nível de Luz | Funciona na Água? |
| :--- | :--- | :---: | :---: |
| **Fogo (Clássicos)** | Tocha (`14`), Lanterna (`15`), Fogueira (`15`), Abóbora de Halloween (`15`), Balde de Lava (`15`) | `14–15` | Não (apaga) |
| **Fogo (Especiais)** | Tocha das Almas (`10`), Lanterna das Almas (`10`), Fogueira das Almas (`10`), Vara de Blaze (`10`), Velas (`9`), Pó de Blaze / Creme de Magma (`8`), Tocha de Redstone (`7`), Bloco de Magma (`6`) | `6–10` | Não (apaga) |
| **Aquáticos / Mágicos** | Lanterna do Mar (`15`), Pedra Luminosa (`15`), Cogubrilho (`15`), Froglights (`15`), Farol (`15`), Conduto (`15`), Haste do End (`14`), Estrela do Nether (`14`), Lâmpada de Cobre (`12–14`), Pepino-do-Mar (`12`), Bagas Brilhantes (`10`), Maçã Dourada Encantada (`10`), Obsidiana Chorosa (`10`), Pó de Pedra Luminosa (`9`), Saco de Tinta Brilhante (`8`), Líquen Brilhante (`7`), Aglomerado de Ametista (`6`) | `6–15` | **Sim** |

---

### 3. Derrubar Árvore Inteira (*Tree Capitator*) + Queda Rápida de Folhas
- Quebre qualquer tronco natural (`*_log`, `*_stem`) segurando um **machado** para derrubar todos os troncos conectados da árvore (até 128 blocos, incluindo árvores grandes, acácias, selva, cerejeira, mangue e árvores do Nether).
- **Proteção contra construções:**
  - Só ativa se houver **folhas naturais** conectadas (`persistent_bit = false`) ou blocos de fungo do Nether — folhas colocadas manualmente por jogadores em decoração **não** ativam.
  - Ignora troncos descascados (`stripped_*`).
  - **Agache** ao quebrar para cortar apenas 1 bloco.
- **Durabilidade proporcional:** Consome durabilidade do machado para cada tronco derrubado, respeitando o encantamento **Inquebrável (*Unbreaking*)** e parando automaticamente se o machado quebrar.
- **Queda Rápida de Folhas (*Fast Leaf Decay*):** Após derrubar a árvore, as folhas naturais daquela copa decaem em poucos segundos com drops normais de mudas, maçãs e gravetos (sem afetar árvores vizinhas).

---

### 4. Mineração em Veio (*Vein Miner*)
- Funciona exclusivamente com **Picareta de Diamante** e **Picareta de Netherite**.
- **Agache** ao quebrar qualquer minério para minerar todo o veio conectado (até 64 blocos), agrupando automaticamente variantes normais e de ardósia (*deepslate*).
- **Minérios suportados:** Carvão, Ferro, Cobre, Ouro, Redstone, Lápis-Lazúli, Diamante, Esmeralda, Quartzo do Nether, Ouro do Nether e Detritos Ancestrais.
- **Encantamentos e XP:** Respeita **Fortuna (I–III)**, **Toque Suave (*Silk Touch*)**, **Inquebrável (*Unbreaking*)** e gera os orbes de XP correspondentes.

---

### 5. Colheita e Replantio com 1 Clique (*Right-Click Harvest*)
- Funciona exclusivamente segurando uma **foice / enxada** (`*_hoe`).
- Interaja (clique direito / toque) em plantações maduras para colher e replantar automaticamente no estágio 0, consumindo 1 de durabilidade da foice (respeitando **Inquebrável**) e aplicando **Fortuna**.

| Plantação | Drops Colhidos (já descontando 1 para replantio) | Suporte a Fortuna |
| :--- | :--- | :---: |
| **Trigo** | `1` Trigo + `0–3` Sementes | Sim (sementes) |
| **Cenoura** | `1–4` Cenouras | Sim |
| **Batata** | `1–4` Batatas (+ 2% Batata Venenosa) | Sim |
| **Beterraba** | `1` Beterraba + `0–3` Sementes | Sim (sementes) |
| **Fungo do Nether** | `1–3` Fungos do Nether | Sim |
| **Cacau** | `2` Sementes de Cacau (preserva direção no tronco) | — |

---

### 6. Barra de Vida Universal (Mobs Vanilla, Mobs de Mods e Jogadores)
- Lê dinamicamente o componente de vida (`minecraft:health`) de qualquer entidade viva — funciona automaticamente com **mobs vanilla, mobs de outros add-ons/mods e jogadores**.
- Exibe sempre **vida restante / vida total** (ex: `14/20` ou `350/500`).
- **Preserva Etiquetas (*Name Tags*):** Se um mob receber um nome customizado, o nome original é mantido e exibido junto da barra.
- **Padrão:** Sobre a cabeça. Totalmente personalizável no menu `!utilidades`:

| Opção | Valores Disponíveis |
| :--- | :--- |
| **Modo de Exibição** | `Sobre a cabeça (Padrão)` · `Na HUD ao olhar` · `Ambos (Cabeça + HUD)` · `Desativado` |
| **Estilo Visual** | `Barra colorida (████░░ 16/20)` · `Corações (♥♥♥♥♡ 16/20)` · `Compacto (♥ 16/20 HP)` |
| **Mostrar em Jogadores** | `Ligado (Padrão)` · `Desligado` |
| **Mostrar Nome do Mob** | `Ligado (Padrão)` · `Desligado` |

---

### 7. Durabilidade no Tooltip (`Lore`) + Aviso de Durabilidade Crítica
- Adiciona automaticamente a linha **`Durabilidade: atual / máxima`** na caixa de tooltip de qualquer ferramenta, arma, armadura, arco, escudo, élitro ou item durável (inclusive de outros add-ons), exatamente junto ao dano e encantamentos.
- **Cores dinâmicas:** Verde (`> 50%`) → Amarelo (`20%–50%`) → Vermelho (`≤ 20%`).
- Preserva qualquer outro `Lore` existente no item e só atualiza quando a durabilidade realmente muda (sem piscar a animação na mão).
- **Aviso Crítico:** Quando um item em uso (ferramenta, arma ou armadura) atinge `≤ 10%` ou `≤ 10` usos restantes, dispara um alerta visual rápido na tela + som sutil (`note.pling`) para evitar perder equipamentos encantados com *Remendo (Mending)*.

---

### 8. Sobrevivência & Qualidade de Vida (QoL)
- **Reposição Automática na Mão (*Auto-Refill*):** Quando acaba um stack de blocos que você está colocando ou uma ferramenta/arma quebra, o addon procura outro item igual no inventário e move automaticamente para o mesmo slot da hotbar.
- **Coordenadas da Morte (*Death Info*):** Ao morrer, envia uma mensagem privada no chat só para você com a **dimensão** e as **coordenadas exatas (X, Y, Z)**, além de exibir a distância em metros na HUD até você chegar a `≤ 5` blocos do local (ou limpar pelo menu).
- **Portas Duplas Sincronizadas:** Abrir ou fechar manualmente uma porta de madeira/cobre que tenha outra porta gêmea ao lado abre/fecha as duas juntas automaticamente (portas de ferro permanecem controladas por redstone).

---

## Como Abrir o Menu e Comandos

| Atalho / Comando | Função |
| :--- | :--- |
| **Agachar + usar um Relógio** | Abre o **Menu de Configurações** visual no jogo (funciona no Survival **mesmo sem cheats**). |
| `/scriptevent us:menu` | Abre o **Menu de Configurações** via comando (100% estável sem Beta APIs). |
| `/scriptevent us:offhand` | Move/troca o item de iluminação entre a mão principal e a mão secundária. |
| `!utilidades` / `!us` / `!offhand` | *(Opcional)* Funciona automaticamente caso o mundo esteja com Beta APIs ativado. |

---

## Estrutura do Add-On

```text
Utilidades-de-Sobrevivencia/
├── README.md
├── UtilidadesDeSobrevivencia.mcaddon
└── behavior_pack/
    ├── manifest.json
    ├── pack_icon.png
    ├── texts/
    │   ├── languages.json
    │   ├── pt_BR.lang
    │   └── en_US.lang
    └── scripts/
        ├── main.js               # Eventos, comandos de chat e loops principais
        ├── config.js             # Constantes, tabelas de luz/minérios/plantações e configs persistentes
        ├── utils.js              # Helpers de durabilidade, encantamentos, ferramentas e nomes de mobs
        ├── lighting.js           # Luz dinâmica, apagar fogo na água, itens dropados e offhand rápido
        ├── tree_vein.js          # Tree Capitator, Fast Leaf Decay e Vein Miner (Diamante/Netherite)
        ├── farming_doors.js      # Colheita com 1 clique (foice) e Portas duplas sincronizadas
        ├── health_bar.js         # Barra de vida universal (mobs vanilla, mods e jogadores)
        ├── durability_refill.js  # Durabilidade no Lore, alerta crítico, Auto-Refill e coordenadas da morte
        └── ui.js                 # Menu visual de configurações (@minecraft/server-ui)
```
