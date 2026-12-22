# Estrutura do Projeto - IdlePoke

Este documento mapeia a estrutura de arquivos do projeto **IdlePoke** para facilitar a manutenção e navegação.

## 📂 Estrutura de Diretórios

### 📁 Raiz (Root)
- `index.html`: shell de redirecionamento para `/react-version/` (não é o entry do app).
- `package.json`: Dependências e scripts do projeto.
- `vite.config.ts`: Configuração do build Vite.
- `style.css`: CSS legado da versão vanilla (não usado pelo build).
- `README.md`: Documentação geral do projeto.
- `roadmap.md`: Planejamento de recursos e bugs.

### 📁 assets/
- `backgrounds/`: não existe na raiz. Os mapas estão em `react-version/public/assets/backgrounds/`.
- `fonts/`: Fontes personalizadas para o jogo.
- `other/`: Ícones de redes sociais, avatares e elementos da UI.
- `sprites/`: cópia legada de sprites 96x96. A fonte usada pelo app é `react-version/public/assets/sprites/`.

### 📁 react-version/ (Core do Jogo)
- **src/**
    - **assets/**: Imagens estáticas, logos e ícones internos.
    - **components/**: Componentes da UI (Botões, Painéis, Modais, Tela de Batalha).
    - **data/**: 
        - `db.js`: Banco de dados principal de Pokémon.
        - `evolutions.js`: Regras de evolução.
        - `expTable.ts`: Tabela de experiência.
        - `learnsets.ts`: Lista de movimentos por nível.
        - `moves.ts`: Definições de movimentos.
        - `routes.js`: Dados de mapas e regiões.
        - `upgrades.ts`: Dados de melhorias passivas.
    - **hooks/**: Lógica de estado reutilizável (ex: `usePokeState.ts`).
    - **types/**: Definições de tipos TypeScript para o projeto.
    - **utils/**: Funções auxiliares (ex: áudio, cálculos).
    - **App.tsx**: Componente principal que coordena o estado global e a renderização da UI.
    - **App.css**: Estilos específicos da aplicação.
    - **index.css**: Variáveis globais, temas (Glass, Cyberpunk, etc.) e resets.

## 🔑 Legendas de Componentes Chave
- **BattleScreen**: Lógica e visual da luta em tempo real.
- **MapPanel**: Navegação pelas regiões e rotas.
- **PokedexPanel**: Visualização de dados de Pokémon.
- **MartPanel**: Sistema de compras e economia.
- **usePokeState**: O "cérebro" do jogo (gerencia dinheiro, equipe, progresso, etc.).
