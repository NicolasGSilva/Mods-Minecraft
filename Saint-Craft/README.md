# Saint Craft (`v0.1.0`) — Minecraft Bedrock Edition (1.21+)

Add-On de **Saint Seiya (Os Cavaleiros do Zodíaco)** para **Minecraft Bedrock Edition 1.21+**, usando Script API estável (`@minecraft/server 1.14.0` + `@minecraft/server-ui 1.3.0`, sem necessidade de Beta APIs).

## Destaques da v0.1.0

### 1. 29 Armaduras Reais 3D (116 Peças Vestíveis) + 17 Caixas de Pandora 3D
* **5 Armaduras de Bronze:** *Pégaso, Dragão, Cisne, Andrômeda e Fênix* (proteção equivalente a **Ferro + Proteção II**).
* **12 Armaduras de Ouro Base:** *Áries, Touro, Gêmeos, Câncer, Leão, Virgem, Libra, Escorpião, Sagitário, Capricórnio, Aquário e Peixes* (proteção equivalente a **Netherite + Proteção II**).
* **12 Armaduras Divinas de Ouro (Soul of Gold):** **3x a resistência da Armadura de Ouro**, com asas/ornamentos 3D exclusivos de cada signo.
* **Unicidade Global:** Existe apenas **1 exemplar no mundo** de cada uma das 17 armaduras.
* **Sem Mistura de Peças:** Não é possível combinar peças de constelações diferentes.
* **Caixas de Pandora 3D:** Coloque no chão e interaja para vestir/guardar o set completo (agache + interaja para recolher). Enquanto guardada, a armadura **regenera durabilidade lentamente**. Se quebrar em batalha, o jogador perde o direito e ela retorna ao destino/novo guardião.

### 2. Sistema de Cosmo, Sentidos & Peso X
* **Despertar (30 abates hostis):** Libera o **6º Sentido** (`100` Cosmo Máx), entrega o **Foco de Cosmo** e sorteia aleatoriamente 1 Armadura de Bronze disponível.
* **Crescimento & Regeneração:** Abates aumentam o Cosmo Máximo (`+2` comum, `+15` forte, `+80` Boss Vanilla, `+150` Cavaleiro de Ouro). Regeneração: `+1/s` em movimento/combate e `+3/s` parado.
* **Patamares de Sentidos:**
  * **6º Sentido (`100`):** Mínimo para Bronze + buffs com/sem armadura.
  * **7º Sentido (`1.000`):** Mínimo para Ouro + libera Técnicas Supremas + buffs elevados.
  * **8º Sentido (`3.000`):** Mínimo para Armadura Divina + purificação de debuffs + buffs máximos.
* **Peso X:** Vestir uma armadura acima do seu Sentido aplica lentidão/fadiga extrema e reduz a vida para **1 coração**.

### 3. Armaduras Divinas & Itens com Ikhor
* **Itens com Ikhor:**
  * **Adaga Dourada:** Obtida no **Salão do Mestre** ao conquistar as 12 Casas.
  * **Pulseira de Flores:** Obtida toda vez que derrotar o **Dragão do Fim**.
* **Transformação Temporária:** Com uma Armadura de Ouro equipada + item com Ikhor no inventário + **8º Sentido**, ative pelo Menu do Cavaleiro (`Agachar + Usar Foco de Cosmo`). Consome `15 Cosmo/s` até zerar (ou desativar manualmente), retornando à Armadura de Ouro normal sem quebrar.

### 4. As 12 Casas do Zodíaco (`X=0, Z=0`) & Sistema de Protetor
* Estrutura grega monumental gerada automaticamente em **`(0, 0)`** com **Relógio de Fogo**, **12 Casas**, **Salão do Mestre** e **proteção 100% indestrutível**.
* **Guardiões das 12 Casas:** Áries (**Skamar**), Touro (**Takumi**), Gêmeos (**Saga**), Câncer (**Jinu**), Leão (**Wukong**), Virgem (**Greed**), Libra (**Gustavo**), Escorpião (**Milo**), Sagitário (**Aiolos**), Capricórnio (**Shura**), Aquário (**Camus**) e Peixes (**Afrodite**).
* **Invasão vs Duelo Direto:**
  * **Invasão (subindo a pé):** Morte convencional e barreira anti-fuga entre Casas.
  * **Duelo Direto (NPC Guarda na entrada):** Desafie qualquer Casa diretamente com **nocaute (sem morte)**.
* **Sucessão de Protetor:** Ao vencer o guardião, o jogador recebe a Armadura de Ouro e vira o **Protetor da Casa**. Se recusar um desafio online, perde a armadura no ato para um NPC assumir; se estiver offline, um NPC com o mesmo poder defende (e se cair, o jogador perde a armadura ao logar).

### 5. Controles & Comandos
* **Usar `Foco de Cosmo`:** Dispara a técnica ativa (golpes massivos causam destruição/congelamento/fogo real fora do Santuário!).
* **Agachar + Usar `Foco de Cosmo`:** Abre o **Menu do Cavaleiro** (trocar técnica, buffs de Cosmo, Armadura Divina, registro de donos).
* **Admin:** Item `Cetro do Grande Mestre (Admin)` no Criativo ou `/scriptevent saintcraft:admin`.

## Instalação
1. Importe [`SaintCraft.mcaddon`](./SaintCraft.mcaddon) no Minecraft Bedrock Edition (1.21.10+).
2. Ative o **Pacote de Comportamento** e o **Pacote de Recursos** no mundo.
