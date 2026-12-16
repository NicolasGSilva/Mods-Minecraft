# Space-Control — Add-On para Minecraft Bedrock (v1.0.1)

Add-On de domínio espacial e temporal para **Minecraft Bedrock Edition 1.21+** usando Script API estável (`@minecraft/server 1.14.0` e `@minecraft/server-ui 1.3.0`), **sem necessidade de ativar Beta APIs**.

> **Download pronto para jogar:** [`SpaceControl.mcaddon`](./SpaceControl.mcaddon)

---

## Como Instalar
1. Baixe o arquivo [`SpaceControl.mcaddon`](./SpaceControl.mcaddon).
2. Abra o arquivo diretamente com o Minecraft Bedrock (clique duplo no Windows ou "Abrir com Minecraft" no Android/iOS).
3. Ao criar ou editar seu mundo, ative **Space-Control v1.0.1** em **Pacotes de Comportamento** e **Pacotes de Recursos**.

---

## Itens & Receitas (Bancada de Trabalho)

### 1. As 3 Portal Guns (3D na mão + 2D no inventário)
Cada jogador pode registrar **1 exemplar de cada** Portal Gun. Cada arma possui seu próprio par independente de **Portal de Entrada** e **Portal de Saída**.

| Item | Dimensão Permitida | Cores dos Portais | Receita (3×3) |
| :--- | :--- | :--- | :--- |
| **Portal Gun** (`spacecontrol:portal_gun`) | Apenas **Overworld** | **Azul** (Entrada) ↔ **Laranja** (Saída) | 4× Lingote de Ferro + 3× Diamante + 1× Olho do Ender |
| **Nether Portal Gun** (`spacecontrol:nether_portal_gun`) | Apenas **Nether** | **Vermelho** (Entrada) ↔ **Roxo** (Saída) | 4× Vara de Blaze + 3× Diamante + 1× Olho do Ender |
| **Rick & Morty Portal Gun** (`spacecontrol:rick_morty_portal_gun`) | **Todas** (interdimensional) | **Verde Espiralado** ↔ **Verde Espiralado** | 4× Pedra do Fim + 2× Lingote de Netherite + 1× Pérola de Ender |

**Layout das Receitas:**
- **Portal Gun:** `IID / IED / ID ` (`I` = Ferro, `D` = Diamante, `E` = Olho do Ender)
- **Nether Portal Gun:** `BBD / BED / BD ` (`B` = Vara de Blaze, `D` = Diamante, `E` = Olho do Ender)
- **Rick & Morty Portal Gun:** `SPS / SNS /  N ` (`S` = Pedra do Fim, `P` = Pérola de Ender, `N` = Lingote de Netherite)

#### Mecânicas das Portal Guns
- **Menu de Seleção:** Ao usar qualquer Portal Gun, a mira exata é capturada no momento do clique e abre um menu para escolher **Abrir Portal de Entrada**, **Abrir Portal de Saída** ou **Fechar Portais**.
- **Alcance de 50 Blocos:** O feixe viaja até **50 blocos** — se atingir parede, chão ou teto, o portal abre alinhado à superfície; se não atingir nada, abre **flutuando no ar** no limite de 50 blocos.
- **Bidirecionais & Persistentes:** Você pode atravessar tanto **Entrada → Saída** quanto **Saída → Entrada**. Os portais permanecem no local mesmo após o uso ou desconexão do jogador.
- **Tudo Atravessa:** Qualquer jogador, mob, item dropado e projétil pode atravessar os portais com teleporte suave. Sair de um portal no ar aplica dano de queda normal.
- **Link Interdimensional:** A **Rick & Morty Portal Gun** conecta portais mesmo entre dimensões diferentes (ex: Overworld ↔ Nether ↔ The End).

---

### 2. The World — Relógio de Bolso (`spacecontrol:the_world`)
Um relógio de bolso dourado com núcleo de Olho do Ender que congela o tempo em toda a dimensão.

- **Receita (3×3):** `GGG / GEG / GGG` (8× Lingote de Ouro + 1× Olho do Ender).
- **Duração baseada no XP (sem limite):** O tempo parado dura exatamente o seu **nível de XP atual em segundos** (ex: Nível `23` = `23` segundos; Nível `1` = `1` segundo).
- **Custo & Cooldown:** Custa **1 nível de XP** ao ativar (mesmo encerrando antes da hora) e possui **5 segundos de cooldown** após o fim do efeito.
- **Encerramento Antecipado:** Use o relógio novamente (enquanto estiver no estado **Ativo** brilhando e girando) para devolver o tempo ao normal antes do término.
- **Dimensão Inteira Congelada:**
  - Congela ciclo dia/noite, clima, `randomTickSpeed`, jogadores sem relógio, mobs, itens, explosões e projéteis.
  - **Projéteis Congelados no Ar:** Flechas, tridentes, bolas de neve e projéteis disparados durante o tempo parado ficam suspensos no ar e disparam todos juntos quando o tempo volta.
  - **Dano Acumulado:** Golpes aplicados em alvos congelados acumulam dano e empurrão — tudo explode simultaneamente quando o tempo volta a fluir!
- **Resistência Proporcional no Multiplayer:**
  - Outro jogador na mesma dimensão que possua o **próprio** *The World* no inventário resiste automaticamente por até o próprio **nível de XP em segundos**, sem gastar XP e sem sofrer cooldown.
  - Ele não pode ativar o próprio relógio enquanto o tempo já estiver parado por outro jogador. Se o tempo do relógio dele for menor (ou se ele soltar o relógio), congela pelo tempo restante.

---

## Sistema de Registro Único & Controle Rígido
- Cada jogador pode possuir apenas **1 exemplar registrado** de cada um dos 4 itens (`Portal Gun`, `Nether Portal Gun`, `Rick & Morty Portal Gun` e `The World`).
- Ao ser craftado, o item recebe o **nome do dono** (`Portal Gun [Nome]`, `The World [Nome]`) e fica vinculado exclusivamente a ele — outros jogadores não conseguem usá-lo nem obter resistência com um relógio que não seja seu.
- Tentar craftar uma cópia adicional enquanto já existe um exemplar registrado bloqueia a duplicata e devolve os materiais automaticamente.
- **Controle Rígido:** O registro só é liberado quando o exemplar original for **efetivamente destruído** (lava, fogo, cacto, explosão, void ou despawn). Caso o item seja perdido ou guardado em algum lugar, o registro continua ativo.
