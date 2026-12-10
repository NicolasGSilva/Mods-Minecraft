# Saint Craft — Add-On para Minecraft Bedrock (v0.1.1)

Add-On completo de **Saint Seiya (Os Cavaleiros do Zodíaco)** para **Minecraft Bedrock Edition 1.21+** usando Script API estável (`@minecraft/server 1.14.0` e `@minecraft/server-ui 1.3.0`), **sem necessidade de ativar Beta APIs**.

> **Download pronto para jogar:** [`SaintCraft.mcaddon`](./SaintCraft.mcaddon)

### Novidades & Correções da `v0.1.1`
- **Redesign HD das 29 Armaduras 3D:** Texturas refeitas em **128×128** com sombreamento metálico, biselamento, gemas luminosas, capas dobradas, elmos de rosto aberto (sem tampar os olhos), asas com recorte alfa de penas/chamas/gelo e **ícones 32×32 HD**.
- **Correção das Caixas de Pandora 3D:** Posicionamento movido para fora do modo somente-leitura (`system.run`), agora colocáveis normalmente no chão.
- **Correção das Armaduras de Bronze no Inventário:** Categoria `equipment` limpa + remoção de `glint: false` + nomes explícitos (`Bronze` / `Ouro` / `Divina`) para busca instantânea.
- **Correção da Geração das 12 Casas em `(0, 0)`:** Carregamento forçado de chunks via `tickingarea` temporária + comandos nativos `/fill`, garantindo que todo o Santuário, Relógio de Fogo e 12 Casas apareçam mesmo em mundos já criados.

---

## Como Instalar
1. Baixe o arquivo [`SaintCraft.mcaddon`](./SaintCraft.mcaddon).
2. Abra o arquivo diretamente com o Minecraft Bedrock (clique duplo no Windows ou "Abrir com Minecraft" no Android/iOS).
3. Ao criar ou editar seu mundo, ative **Saint Craft v0.1.0** em **Pacotes de Comportamento** e **Pacotes de Recursos**.
4. Ao entrar no mundo pela primeira vez, o **Santuário e as 12 Casas do Zodíaco** se erguerão automaticamente em **`X=0, Z=0`**.

---

## Log Completo de Funcionalidades

### 1. Sistema de Cosmo, Sentidos e Penalidade de Peso X
- **Despertar Inicial:** Derrote **30 mobs hostis** para despertar o **6º Sentido**, receber seus primeiros `100` pontos de Cosmo, o item **`Foco de Cosmo`** e ser escolhido aleatoriamente (sorte) por uma das **5 Armaduras de Bronze** ainda disponíveis no mundo.
- **Evolução do Cosmo Máximo:** Cada abate aumenta seu Cosmo Máximo:
  - Mob hostil comum: **`+2` Cosmo Máx**
  - Mobs fortes (*Warden, Ravager, Elder Guardian, Piglin Brute, Evoker*): **`+15` Cosmo Máx**
  - Bosses Vanilla (*Wither, Dragão do Fim*): **`+80` Cosmo Máx**
  - Cavaleiro de Ouro (Boss): **`+150` Cosmo Máx**
- **Regeneração de Cosmo Atual:** **`+1 ponto/s`** lutando ou se movimentando | **`+3 pontos/s`** parado (`+1/s` extra usando a Armadura de Virgem).
- **Peso X (Armadura acima do Sentido):** Tentar vestir qualquer armadura sem possuir o Cosmo/Sentido mínimo exigido aplica **Peso X** (Lentidão extrema + Fadiga + Fraqueza) e reduz o jogador para **1 coração (2 HP)**.

| Sentido | Cosmo Máx. Necessário | Armadura Liberada | Buffs Sem Armadura | Buffs Com Armadura | Multiplicador de Golpes |
| :--- | :---: | :--- | :--- | :--- | :---: |
| **6º Sentido** | `100` | **Bronze** | Velocidade I | Velocidade I + Força I + Pressa I | `1.0x` |
| **7º Sentido** | `1.000` | **Ouro** | Velocidade II + Força I | Velocidade II + Força II + Resistência I + Salto I + **Técnicas Supremas** | `1.55x` |
| **8º Sentido (Arayashiki)** | `3.000` | **Ouro Divina** | Velocidade II + Força II + Resistência I + Purificação | Velocidade III + Força III + Resistência II/III + Salto II + Purificação + **Armadura Divina** | `2.2x` (`3.52x` na Divina) |

---

### 2. 29 Armaduras Reais 3D (116 Peças) & Caixas de Pandora 3D
Todas as armaduras são **armaduras vestíveis reais** (Elmo, Peitoral, Calças e Botas) com **modelos 3D customizados (`attachables`)** — chifres, elmos alados, escudos de braço, correntes, caudas, capas e asas divinas *Soul of Gold*.

| Tier | Quantidade | Proteção Equivalente | Como Obter no Survival |
| :--- | :---: | :--- | :--- |
| **Bronze** | 5 sets (20 peças) | **Ferro + Proteção II** | Sorteio aleatório ao despertar o **6º Sentido** (30 abates hostis). |
| **Ouro (Base)** | 12 sets (48 peças) | **Netherite + Proteção II** | Exclusivamente derrotando o respectivo **Cavaleiro de Ouro** nas 12 Casas. |
| **Ouro Divina (Soul of Gold)** | 12 sets (48 peças) | **3× a resistência da Ouro** | Transformação temporária: Armadura de Ouro + item com **Ikhor** + **8º Sentido** (drena `15 Cosmo/s`; ao zerar, retorna à Ouro sem quebrar). |

- **Unicidade Global:** Existe apenas **1 exemplar no mundo** de cada uma das 17 armaduras (5 Bronze + 12 Ouro).
- **Sem Mistura de Peças:** Não é possível misturar peças de armaduras diferentes; trocar de armadura exige trocar o conjunto completo.
- **Durabilidade & Caixa de Pandora 3D:** Coloque a Caixa de Pandora no chão e interaja para vestir ou guardar o set completo (**agache + interaja** para recolher a urna). Enquanto guardada na urna, a armadura **regenera durabilidade lentamente**. Se quebrar completamente em batalha, o jogador perde o direito de usá-la e ela volta para o destino (roleta de Bronze / novo guardião de Ouro).

---

### 3. Itens com Ikhor (DNA Divino) & Transformação Divina
| Item | Como Obter no Survival | Função |
| :--- | :--- | :--- |
| **Adaga Dourada `[Ikhor]`** | Recompensa máxima no **Salão do Mestre** após conquistar todas as **12 Casas**. | Permite despertar a **Armadura Divina** de qualquer Armadura de Ouro equipada (com 8º Sentido). |
| **Pulseira de Flores `[Ikhor]`** | Concedida automaticamente **toda vez que derrotar o Dragão do Fim**. | Permite despertar a **Armadura Divina** de qualquer Armadura de Ouro equipada (com 8º Sentido). |

---

### 4. Catálogo Completo de Golpes & Impacto no Terreno
Use o **`Foco de Cosmo`** para disparar a técnica selecionada (**agache + use** para abrir o Menu do Cavaleiro). Sem armadura, quem já possui os Sentidos dispõe dos golpes básicos **`Disparo de Cosmo`** e **`Onda de Cosmo`**.
- **Fora do Santuário:** Golpes massivos causam destruição e efeitos reais no terreno (*Explosão Galáctica* abre crateras gigantes, *Execução Aurora* congela tudo à frente em gelo compacto/azul, *Ave Fênix* incendeia, *Corte Excalibur* rasga o chão, *Relâmpago de Plasma* invoca raios).
- **Dentro do Santuário:** **100% indestrutível** — nenhum bloco pode ser quebrado, congelado ou explodido.

#### Os 5 Cavaleiros de Bronze
| Constelação | Golpe 1 | Golpe 2 | Técnica Suprema (7º Sentido) | Passiva do Set |
| :--- | :--- | :--- | :--- | :--- |
| **Pégaso** | *Meteoro de Pégaso* | *Cometa de Pégaso* | *Turbilhão de Pégaso* | Velocidade extra e poder de milagre com vida baixa |
| **Dragão** | *Cólera do Dragão* | *Escudo do Dragão* | *Cólera dos Cem Dragões* | Resistência frontal elevada |
| **Cisne** | *Pó de Diamante* | *Trovão Aurora* | *Execução Aurora* | Agilidade e resistência glacial |
| **Andrômeda** | *Corrente Nebulosa* | *Defesa Circular* | *Tempestade Nebulosa* | Regeneração leve contínua |
| **Fênix** | *Ave Fênix* | *Golpe Fantasma de Fênix* | *Explosão das Cinzas* | Imunidade a fogo + **Ressurreição da Fênix** |

#### Os 12 Cavaleiros de Ouro (Guardiões & Jogadores)
| Casa | Signo | Guardião NPC | Golpe 1 | Golpe 2 | Técnica Suprema | Passiva do Set |
| :---: | :--- | :--- | :--- | :--- | :--- | :--- |
| **1ª** | **Áries** | **Skamar** | *Revolução Estelar* | *Muralha de Cristal* | *Extinção Estelar* | Reparo e suporte cósmico |
| **2ª** | **Touro** | **Takumi** | *Grande Chifre* | *Postura Inabalável* | *Titan's Nova* | Vida máxima extra e estabilidade |
| **3ª** | **Gêmeos** | **Saga** | *Explosão Estelar* | *Outra Dimensão* | *Explosão Galáctica* | Poder cósmico amplificado |
| **4ª** | **Câncer** | **Jinu** | *Fogo Fátuo* | *Almas do Yomotsu* | *Ondas do Inferno* | Roubo de vida ao abater inimigos |
| **5ª** | **Leão** | **Wukong** | *Cápsula do Poder* | *Presas do Leão* | *Relâmpago de Plasma* | Pressa e velocidade de combate |
| **6ª** | **Virgem** | **Greed** | *Rendição Divina* | *Ciclo das Seis Existências* | *Tesouro do Céu* | Regeneração de Cosmo `+1/s` extra |
| **7ª** | **Libra** | **Gustavo** | *Cólera do Dragão Dourado* | *Escudos de Libra* | *Cólera dos Cem Dragões* | Equilíbrio supremo ataque/defesa |
| **8ª** | **Escorpião** | **Milo** | *Agulha Escarlate* | *Restrição* | *Agulha Escarlate: Antares* | Acúmulo de veneno escarlate |
| **9ª** | **Sagitário** | **Aiolos** | *Flecha Dourada* | *Voo de Sagitário* | *Trovão Atômico* | Queda suave permanente |
| **10ª** | **Capricórnio** | **Shura** | *Corte Excalibur* | *Lâmina Cruzada* | *Dança da Excalibur* | Golpes cortantes devastadores |
| **11ª** | **Aquário** | **Camus** | *Pó de Diamante Dourado* | *Esquife de Gelo* | *Execução Aurora* | Desacelera atacantes ao sofrer dano |
| **12ª** | **Peixes** | **Afrodite** | *Rosas Diabólicas Reais* | *Rosas Piranhas* | *Rosa Sangrenta* | Imunidade a veneno + contra-ataque venenoso |

---

### 5. Santuário Monumental (`X=0, Z=0`), Boss Fights e Sucessão de Protetores
- **Estrutura Única em `(0, 0)`:** Praça de entrada com o **NPC Guarda do Santuário**, **Relógio de Fogo gigante** com 12 chamas, escadaria grega em subida conectando as **12 Casas do Zodíaco** e o **Salão do Mestre** no topo. **100% indestrutível.**
- **Sem spawn aleatório de mobs pelo mapa:** Os únicos NPCs do addon são os 12 Cavaleiros de Ouro (confinados às suas respectivas Casas) e o Guarda na entrada.
- **Invasão (subindo a pé):**
  - Barreira anti-fuga impede avançar para a Casa seguinte sem derrotar o Cavaleiro da Casa anterior.
  - Derrota em invasão aplica **morte convencional** do Minecraft.
  - Conquistar todas as 12 Casas libera o **Salão do Mestre** e a **`Adaga Dourada [Ikhor]`**.
- **Duelo Direto (via NPC Guarda na entrada):**
  - Permite desafiar diretamente qualquer Casa específica (ex.: ir direto desafiar a 5ª Casa de Leão) sem precisar subir as anteriores.
  - Derrota em duelo funciona como **nocaute** (cura e teleporta de volta à entrada **sem morrer nem perder itens**).
- **Sistema de Protetor da Casa:**
  - Quem derrota o guardião de uma Casa recebe a Armadura de Ouro única e se torna o **Protetor da Casa**.
  - **Protetor Online:** Recebe convite de duelo (30s). Se aceitar, duelo PvP pela Casa; **se recusar ou o tempo acabar, perde a Armadura de Ouro no ato** e um NPC assume imediatamente a defesa!
  - **Protetor Offline:** Um NPC guardião escalado com o **mesmo poder de Cosmo** do Protetor defende a Casa. Se o NPC for derrotado, o desafiante ganha a Armadura e o Protetor offline **perde a armadura ao logar**.

---

## Controles, Menu e Comandos

| Atalho / Comando | Função |
| :--- | :--- |
| **Usar `Foco de Cosmo`** | Dispara a técnica selecionada da constelação atual. |
| **Agachar + usar `Foco de Cosmo`** | Abre o **Menu do Cavaleiro** (trocar técnica, buffs de Cosmo, Armadura Divina, donos das 17 armaduras). |
| **Interagir com o Guarda (`0, 0`)** | Abre o menu de **Duelo Direto** e status das 12 Casas. |
| **Usar `Cetro do Grande Mestre (Admin)`** | Abre o **Painel Admin** (reconstruir Santuário, respawnar NPCs, ajustar Cosmo, testar Ikhor, resetar armaduras). |
| `/scriptevent saintcraft:menu` | Abre o Menu do Cavaleiro via comando. |
| `/scriptevent saintcraft:cycle` | Alterna rapidamente para a próxima técnica. |
| `/scriptevent saintcraft:admin` | Abre o Painel Admin via comando. |
| `/scriptevent saintcraft:build` | Força a construção/reconstrução do Santuário em `(0, 0)`. |

---

## Estrutura do Add-On

```text
Saint-Craft/
├── SaintCraft.mcaddon
├── README.md
├── behavior_pack/
│   ├── manifest.json
│   ├── pack_icon.png
│   ├── entities/          # Guarda do Santuário + 12 Bosses + 17 Caixas de Pandora 3D
│   ├── items/             # 116 peças de armadura + 17 Caixas de Pandora + 4 itens especiais
│   ├── scripts/
│   │   ├── main.js        # Ponto de entrada e eventos
│   │   ├── config.js      # Constelações, golpes, patamares e coordenadas do Santuário
│   │   ├── storage.js     # Persistência de Cosmo, donos únicos e estado do Santuário
│   │   ├── cosmo.js       # 6º/7º/8º Sentidos, Peso X, buffs, Divina e durabilidade
│   │   ├── pandora.js     # Caixas de Pandora 3D e reparo lento
│   │   ├── techniques.js  # Engine das 51+2 técnicas e destruição/efeitos no terreno
│   │   ├── sanctuary.js   # Construtor das 12 Casas, Relógio de Fogo e proteção indestrutível
│   │   ├── duels.js       # Boss Fights, Duelos Diretos, Invasão e Sucessão de Protetor
│   │   └── ui.js          # Menu do Cavaleiro e Painel do Grande Mestre (Admin)
│   └── texts/             # pt_BR, pt_PT, en_US, en_GB
└── resource_pack/
    ├── manifest.json
    ├── pack_icon.png
    ├── attachables/       # 116 attachables 3D das armaduras
    ├── entity/            # 30 client entities (NPCs + Caixas de Pandora)
    ├── models/entity/     # 29 geometrias 3D exclusivas de armadura + Urna + Cavaleiros
    ├── render_controllers/
    ├── textures/          # 137 ícones, 29 texturas 3D de armadura e 30 texturas de entidades
    └── texts/             # pt_BR, pt_PT, en_US, en_GB
```
