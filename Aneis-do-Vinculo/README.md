# Anéis do Vínculo — Add-On para Minecraft Bedrock (v2.4.0)

Add-On completo de **Relacionamento, Cooperação e Família** para **Minecraft Bedrock Edition 1.21+** usando Script API estável (`@minecraft/server 1.14.0` e `@minecraft/server-ui 1.3.0`), **sem necessidade de ativar Beta APIs**.

> **Download pronto para jogar:** [`AneisDoVinculo.mcaddon`](./AneisDoVinculo.mcaddon)

### Novidades e Correções da `v2.4.0`
- **Menus 100% Legíveis (Alto Contraste):** Todos os títulos e botões das UIs foram ajustados para cores escuras em negrito (alto contraste no fundo cinza dos botões), removidos emojis que viravam `□` e removido cinza escuro (`§8`) no fundo preto.
- **Cama de Casal nas 16 Cores do Minecraft:** Agora você pode tingir a Cama de Casal na bancada com qualquer um dos 16 corantes (`Branca`, `Laranja`, `Magenta`, `Azul Claro`, `Amarela`, `Verde Limão`, `Rosa`, `Cinza`, `Cinza Claro`, `Ciano`, `Roxa`, `Azul`, `Marrom`, `Verde`, `Vermelha`, `Preta`), com estrutura `.mcstructure` na cor real colocada no mundo!
- **Quebrar a Cama de Casal devolve a Cama de Casal:** Não vira mais cama normal ao quebrar — recolhe as duas camas juntas e devolve o item exato da Cama de Casal na cor escolhida.
- **Encosta na Parede em Qualquer Direção:** Verifica apenas os 4 blocos que a própria cama ocupa (com auto-rotação e deslocamento automático para encostar rente à parede!).
- **Novos Ícones 3D de Cama:** Texturas da Cama de Casal (16 cores) e da Cama do Filho redesenhadas em perspectiva isométrica estilo cama vanilla do Minecraft.

### Correções da `v2.3.1` (Compatibilidade com Actions & Stuff + 10+ Add-Ons)
- **Novos UUIDs limpos** para evitar conflito com cache antigo do `v2.0.0` no Windows.
- **`item_texture.json`** atualizado para `"resource_pack_name": "vanilla"` para mesclar corretamente o `atlas.items` junto com `Actions & Stuff` e outros packs.
- **Nomes legíveis diretos** em todos os 30 itens (`minecraft:display_name`), eliminando definitivamente nomes `item.aneis:...`.
- **`pack.name`** atualizado para mostrar claramente **`v2.3.1`** na tela do Minecraft.

### Novidades da `v2.3.0`
- **Vocações Permanentes do Jovem (Amor ≥ 70):** No Menu do Filho, escolha entre:
  - **⚒ Ferreiro:** conserta `+25` de durabilidade do item na sua mão periodicamente.
  - **⚗ Alquimista:** prepara elixires (Resistência ao Fogo, Regeneração II ou Velocidade II).
  - **🧭 Explorador:** fareja Diamantes, Esmeraldas, Ouro e Detritos Ancestrais próximos e avisa as coordenadas!
- **Altar de Casamento & Festa de Lua de Mel (`aneis:altar_casamento`):** 4 Quartzos + 2 Ouros + 2 Papoulas + 1 Diamante — celebre no Altar 3D para disparar festa com fogos/corações e ativar **Lua de Mel por 3 dias** (`Regeneração I + Velocidade I + Absorção II`) para ambos!
- **Baú do Filho (`aneis:bau_filho`):** 1 Baú + 1 Ferro + 1 Papoula — marque qualquer Baú/Barril para que seus filhos depositem automaticamente tudo o que coletarem caçando, minerando ou colhendo!

### Novidades da `v2.2.0`
- **Amor Dinâmico (mesmo após Jovem) e Mais Desafiador:** Começa em `30/100`; exige dedicação real para chegar a `70+` (**Ama os Pais**). Se cair para `0–29`, o filho passa a **Odiar** os pais mesmo já sendo Jovem!
- **Personalidade Viva com Ambos os Pais:**
  - **Ama (`70–100`):** dá presentes bons (flores, carne assada, maçã, ferro, ouro), interage com ambos os pais e ganha **Força I + Resistência I + Regeneração I** perto deles!
  - **Odeia (`0–29`):** recusa pedidos, manda mensagens desagradáveis, dá terra/graveto/carne podre, **foge dos pais** e **quebra blocos decorativos da casa de raiva**!
- **Tarefas do Dia a Dia (com ou sem os pais):** **Caçar**, **Minerar** (quebra minérios próximos e guarda na mochila), **Colher** e **Guardião**.
- **Buffs de Paternidade/Maternidade SOMÁVEIS:** Fazer atividades a até 24 blocos do filho soma bônus direto aos buffs do anel do cônjuge (**Caçar** `+1 Força`, **Minerar** `Pressa II + Visão Noturna`, **Colher** `+1 Velocidade + Regeneração I`, **Guardião** `+1 Resistência + +2 Corações`).
- **Espada do Filho Pródigo (`aneis:espada_filho_prodigo`):** 2 Olhos de Ender + 1 Vara de Blaze — causa **10 de dano** na mão do Filho e apenas **2 de dano** na mão de jogadores!

### Novidades da `v2.1.0`
- **Correção Multiplayer / Outros Mods:** Removida dependência circular no Resource Pack (`RP → BP`) que fazia texturas e nomes ficarem invisíveis/bugados em alguns clientes, padronizado `minecraft:icon` para `1.21.10` e adicionados fallbacks `pt_PT` e `en_GB`.
- **Modelos 3D por Fase do Filho:** Geometria 3D própria de **Bebê** (cabeça proporcionalmente maior e corpinho compacto estilo baby mob), geometria de **Criança** e **Jovem**, alternadas automaticamente.
- **Skins Pixel-Art Texturizadas:** Todas as 4 skins do Filho foram refeitas com sombreamento multi-tom, olhos 2×2 com brilho, bochechas rosadas, camada 3D de cabelo/lacinho, gola, cinto dourado e botas.
- **Bebê Restringido ao Berço:** Novo grupo de componentes `aneis:in_cradle` que trava o movimento enquanto o bebê está no Berço (não sai andando nem fica teleportando de volta!).
- **Boneco de Testes (Exclusivo do Criativo):** Novo item `aneis:boneco_teste` (sem receita) que invoca um **Parceiro de Testes** para testar sozinho anéis, proximidade, carinho, buquê, fogo amigo, invocação, aprovação de filhos, separação e redenção!

---

## Como Instalar
1. Baixe o arquivo [`AneisDoVinculo.mcaddon`](./AneisDoVinculo.mcaddon).
2. Abra o arquivo diretamente com o Minecraft Bedrock (clique duplo no Windows ou "Abrir com Minecraft" no Android/iOS).
3. Ao criar ou editar seu mundo, ative **Anéis do Vínculo (Behavior Pack)** e **Anéis do Vínculo (Resource Pack)**.

---

## Log Completo de Funcionalidades e Receitas

### 1. Progressão de Anéis (Anti-Poligamia e Evolução)
- Interaja com outro jogador segurando um anel para enviar o pedido em popup.
- **Anti-poligamia:** cada jogador só pode ter vínculo com 1 parceiro por vez.
- **Impossível remover manualmente:** o anel fica salvo no slot virtual do relacionamento e o jogador recebe o item **Vínculo do Casal** (compatível com a mão secundária/offhand e devolvido ao respawnar).
- **Troca/Evolução:** é permitido trocar por um anel do **mesmo nível ou superior** vindo do mesmo parceiro.

| Anel | Receita (Bancada 3×3) | Habilidades e Buffs |
| :--- | :--- | :--- |
| **Anel de Compromisso** | 4 Papoulas + 4 Dentes-de-leão (em anel) | `+2 corações` e **Força I** a até **250 blocos** do parceiro. |
| **Anel de Namoro (Ouro)** | 8 Barras de Ouro (em anel) | `+6 corações`, **Força I**, **Inventário do Casal (18 slots)** e **Pets Compartilhados**. |
| **Anel de Namoro (Ferro)** | 8 Barras de Ferro (em anel) | `+2 corações`, **Força II**, **Inventário do Casal (18 slots)** e **Pets Compartilhados**. |
| **Anel de Casamento (Diamante)** | 4 Diamantes + 4 Barras de Ouro (em anel) | **Dobro de vida (`+10 corações`)**, **Força I**, **Inventário (27 slots)**, **Invocar Parceiro (< 50% vida)**, **Sem Fogo Amigo**, **Alerta de Vida Crítica** e **Filhos**. |
| **Anel de Casamento (Netherite)** | 4 Barras de Netherite + 4 Barras de Ouro (em anel) | **Força III**, `+4 corações`, **Inventário (27 slots)**, **Invocar Parceiro (< 50% vida)**, **Sem Fogo Amigo**, **Alerta de Vida Crítica** e **Filhos**. |
| **Anel do Eterno Compromisso** | 4 Estrelas do Nether (cantos) + 2 Diamantes + 2 Netherites | **Requer 100 dias casados. Indissolúvel (bloqueia separação).** Até **50 blocos**: **Triplo de vida (`+20 corações`)**, **Força IV**, **Velocidade II**, **Imunidade a Veneno** e **Armadura Sempre Cheia (`Resistência IV`)** + todas as habilidades anteriores. Fora de 50 blocos: buff do Casamento de Diamante. |

---

### 2. Inventário Compartilhado, Menu do Casal e Interações
- **Inventário do Casal (18 slots no Namoro / 27 slots no Casamento):** Invoca um cofre mágico 3D privado à sua frente. Os itens (com encantamentos, nome, lore e durabilidade) são salvos de forma persistente no mundo — **nunca se perdem mesmo se ambos morrerem** — e possui trava anti-duplicação.
- **Rastreador & Álbum de Memórias:** O Menu do Casal exibe distância, direção cardeal (`Norte`, `Sudeste`, etc.), coordenadas do parceiro, dias juntos, carinhos trocados, mobs derrotados em dupla, invocações e status dos filhos.
- **Carinho:** Agachar + interagir com a mão vazia no parceiro solta corações e concede **Regeneração I (5s)** para ambos (cooldown 60s).
- **Proteção Sem Fogo Amigo (Casados+):** Bloqueia dano corpo-a-corpo, flechas/tridentes/projéteis e apaga fogo acidental.
- **Invocação de Emergência (Casados+):** Abaixo de 50% de vida, o cônjuge recebe um alerta e o jogador ferido pode **agachar + usar o Vínculo do Casal** (ou pelo menu) para invocar o parceiro imediatamente.
- **Sincronia de Combate em Dupla (Namoro+):** Derrotar mobs hostis a até **30 blocos** do parceiro concede **XP extra** para os dois.
- **Pets Compartilhados (Namoro+):** Pets domados do parceiro ficam protegidos contra dano do outro, e **agachar + clicar com a mão vazia** assume o comando (sentar/levantar/seguir).
- **Aniversários Automáticos (25, 50, 75 e 100 dias):** Dispara título comemorativo, fogos de coração e entrega **2× Bolo de Aniversário** + **4× Fogos de Coração** para ambos.

---

### 3. Carta de Separação e Arco de Superação
- **Receita:** Livro + Pena + Saco de Tinta + **Bloco de Cobre**.
- Funciona interagindo com o parceiro online **ou usando no ar quando o parceiro está offline** (a penalidade ativa quando o ex-parceiro entrar no mundo). Bloqueada no *Anel do Eterno Compromisso*.
- **Coração Partido:** Quem recebe a carta fica com **metade da vida (5 corações)** e **metade da barra de comida** por **50 dias no jogo** (1.200.000 ticks).
- **Redenção (Superação):** Derrotar **100 mobs hostis** durante o período remove a penalidade e concede um **Buff Eterno** (`+4 corações` e **Força I** permanentes).

---

### 4. Terreno, Casa, Buquê, Comidas Exclusivas e Utilidades
- **Totem de Terreno do Casal** (4 Obsidiana + 4 Ouros + 1 Diamante): Até **2 totens por casal**, área **50×50** sem spawn de mobs hostis, impede sobreposição. Agache + interaja para recolher.
- **Cama de Casal** (2 Camas + Ouro + Papoula): Posiciona duas camas juntas exclusivas do casal; ao acordar de manhã concede **Velocidade I durante o dia inteiro**.
- **Cama do Filho** (1 Cama + Tábua + Lã): Deve ser colocada dentro da área 50×50 do Totem; usada pelo filho (Criança/Jovem) para dormir no próprio quarto à noite.
- **Pedra do Lar** (Pérola do Ender + Diamante + Papoula): Teleporta para a Cama de Casal / Totem (cooldown 2 min).
- **Buquê de Flores** (2 Papoulas + 2 Dentes-de-leão + Papel + Linha): **Regeneração II por 3 min** enquanto o buff do casal estiver ativo (entregar ao parceiro ativa nos dois!).
- **Torta de Frutas do Casal** (Trigo + Açúcar + Ovo + Bagas Doces): **Absorção II + Regeneração I (5 min)**.
- **Bombom de Cacau** (2 Cacaus + Açúcar + Trigo): **Pressa II (4 min)**.
- **Jantar Romântico** (Bife Assado + Batata Assada + Cenoura Dourada + Tigela): **Resistência I + Visão Noturna (6 min)**.
- **Bolo de Aniversário** (Bolo + Maçã Dourada + Bagas Doces): **Regeneração II + Absorção III + Velocidade I (5 min)**.
- **Carta de Amor** (Papel + Pena + Papoula): Envia uma mensagem personalizada em tela cheia para o parceiro.
- **Fogos de Coração** (Papel + Pólvora + Papoula): Chuva festiva de corações.

---

### 5. NPC Inteligente — Filho do Casal (até 2 filhos por casal)
- **Nascimento (Berço da Família — 3 Tábuas + 2 Lãs + Maçã Dourada + Diamante):**
  - Exige estar **Casado**, ter **Totem de Terreno** e **Cama de Casal**, e colocar o Berço a **até 20 blocos da Cama de Casal**.
  - Gênero sorteado aleatoriamente (**Menino ou Menina**) com notificação para ambos os pais.
  - Na primeira interação, um dos pais escolhe **Nome e Aparência** e o **outro cônjuge precisa aprovar** no popup.
- **Berço Seguro:** Enquanto o Bebê está no Berço, fica **100% imune a danos** e não segue os pais.
- **Crescimento e Vida por Fase:**
  - **Bebê (`12 HP`) → Criança (`20 HP`):** **30 dias no jogo**. Precisa comer ao menos **1× a cada 3 dias** ou morre de fome; pode comer até **3× por dia** (`+0,5 dia` de crescimento por refeição).
  - **Criança (`20 HP`) → Jovem (`32 HP`):** **50 dias no jogo**. Pega comida sozinho nos baús/barris próximos até **4× por dia** (`+0,5 dia` de crescimento enquanto Criança).
- **Modos de Comportamento (Agache + clique no filho):**
  - **Seguir-me**, **Ficar em Casa**, **Ajudante de Coleta** (Criança/Jovem: recolhe drops e colhe plantações maduras na mochila de 9 slots) e **Guardião** (Jovem: protege os pais contra monstros).
- **IA de Equipamentos:** Os pais podem dar espadas, machados, tridentes e armaduras (ou colocar na mochila). A IA compara material + encantamentos, **equipa o mais eficiente** e **dropa o mais fraco/inútil**.
- **Fuga sob Permissão (< 35% de vida):** Envia popup pedindo permissão para fugir para casa (`+10 Amor`). Se recusado ou ignorado (`-15 Amor`), continua tomando dano podendo morrer.
- **Personalidade e Contador de Amor (`0–100`):**
  - **Amor ≥ 50 ao virar Jovem → `[Carinhoso]`:** obedece comandos, ajuda em combate/coleta e cura os pais com vida baixa.
  - **Amor < 50 ao virar Jovem → `[Revoltado]`:** não ajuda e não obedece nenhum comando até ser reconquistado com carinho/presentes (`Amor ≥ 75`).
- **Presentes que aumentam o Amor:**
  - *Brinquedos (Bebê/Criança):* **Chocalho de Madeira** (`+8`), **Ursinho de Pelúcia** (`+15`), **Carrinho de Madeira** (`+22`, Criança).
  - *Itens Jovens (Jovem):* **Violão Acústico** (`+12`), **Diário de Aventuras** (`+18`), **Medalhão do Herói** (`+28`).
- **Multiplayer:** O filho só fica spawnado enquanto **pelo menos 1 dos pais estiver online**; quando ambos saem, salva posição, mochila e equipamentos e despawna com segurança, respawnando automaticamente quando um dos pais voltar.

---

## Comandos de Teste

### Painel Admin / Testes Rápidos e Boneco de Testes (Criativo)
```text
/tag @s add aneis_admin
/give @s aneis:boneco_teste
```
*(O **Boneco de Testes** permite testar todas as mecânicas sozinho sem precisar de um 2º jogador! A tag `aneis_admin` libera o botão **🛠 Painel Admin / Testes Rápidos** dentro do Menu do Casal. Para remover: `/tag @s remove aneis_admin`)*

### Anéis e Itens Principais
```text
/give @s aneis:anel_compromisso
/give @s aneis:anel_namoro_ouro
/give @s aneis:anel_namoro_ferro
/give @s aneis:anel_casamento_diamante
/give @s aneis:anel_casamento_netherite
/give @s aneis:anel_eterno
/give @s aneis:carta_separacao
/give @s aneis:vinculo_casal
```

### Terreno, Casa e Utilidades
```text
/give @s aneis:totem_terreno 2
/give @s aneis:cama_casal
/give @s aneis:cama_filho
/give @s aneis:pedra_lar
/give @s aneis:altar_casamento
/give @s aneis:bau_filho
/give @s aneis:carta_amor 4
/give @s aneis:fogos_coracao 16
```

### Buquê e Comidas Exclusivas
```text
/give @s aneis:buque_flores 4
/give @s aneis:torta_casal 4
/give @s aneis:bombom_cacau 4
/give @s aneis:jantar_romantico 4
/give @s aneis:bolo_aniversario 4
```

### Família, Brinquedos e Itens Jovens
```text
/give @s aneis:berco_familia
/give @s aneis:chocalho
/give @s aneis:ursinho_pelucia
/give @s aneis:carrinho_madeira
/give @s aneis:violao_madeira
/give @s aneis:diario_aventuras
/give @s aneis:medalhao_heroi
/give @s aneis:espada_filho_prodigo
```
