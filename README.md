# DesossaPro 🥩

Sistema profissional para gestão de frigoríficos e açougues, com foco em controle de estoque, desossa de carnes e importação de NFe.

## 🚀 Funcionalidades

### ✅ Implementadas
- **Importação de NFe XML**: Importação automática de notas fiscais de entrada
- **Gestão de Estoque**: Controle completo de entrada e saída de produtos
- **Sistema de Desossa**: Cálculo de rendimento e geração de cortes
- **Sistema de Licenciamento**: Controle de acesso e funcionalidades
- **Dashboard Interativo**: Visão geral do negócio em tempo real

### 🔄 Em Desenvolvimento
- **Relatórios Avançados**: Relatórios de rendimento, margem e performance
- **Módulo de Vendas**: Gestão completa de vendas e clientes
- **Backup Automático**: Sistema de backup e recuperação de dados

## 🛠️ Tecnologias

### Backend (Rust + Tauri)
- **Tauri**: Framework para aplicações desktop
- **SQLite**: Banco de dados local
- **Serde**: Serialização/deserialização de dados
- **Tokio**: Runtime assíncrono

### Frontend (React + TypeScript)
- **React 18**: Biblioteca para interfaces de usuário
- **TypeScript**: Tipagem estática para JavaScript
- **Tailwind CSS**: Framework de estilos utilitários
- **DaisyUI**: Componentes prontos para Tailwind

## 📋 Pré-requisitos

- **Node.js** 18+ 
- **Rust** 1.70+
- **Git**

## 🚀 Instalação e Execução

### 1. Clone o repositório
```bash
git clone https://github.com/seu-usuario/desossa-pro.git
cd desossa-pro
```

### 2. Instale as dependências
```bash
# Dependências do frontend
npm install

# Dependências do Rust (automático via Tauri)
```

### 3. Configure as variáveis de ambiente
```bash
# Copie o arquivo de exemplo
cp .env.example .env

# Edite o arquivo .env com suas configurações
```

### 4. Execute em modo de desenvolvimento
```bash
npm run tauri dev
```

### 5. Build para produção
```bash
npm run tauri build
```

## 📁 Estrutura do Projeto

```
DesossaPro/
├── src/                    # Frontend React
│   ├── components/         # Componentes reutilizáveis
│   ├── pages/             # Páginas da aplicação
│   ├── hooks/             # Hooks customizados
│   ├── types/             # Definições TypeScript
│   └── utils/             # Utilitários e helpers
├── src-tauri/             # Backend Rust
│   ├── src/
│   │   ├── api/           # APIs Tauri
│   │   ├── db/            # Modelos e migrações
│   │   ├── services/      # Lógica de negócio
│   │   └── lib.rs         # Configuração principal
│   ├── migrations/        # Migrações do banco
│   └── Cargo.toml         # Dependências Rust
├── .env                   # Variáveis de ambiente
├── .env.example          # Exemplo de configuração
└── README.md             # Documentação
```

## 🔧 Configuração

### Variáveis de Ambiente

O arquivo `.env` contém todas as configurações necessárias:

- **DATABASE_URL**: Caminho do banco SQLite
- **LICENSE_API_***: Configurações da API de licenciamento
- **JWT_SECRET**: Chave secreta para tokens JWT
- **DEV_MODE**: Modo de desenvolvimento (true/false)

### Banco de Dados

O sistema utiliza SQLite com migrações automáticas. O banco é criado automaticamente na primeira execução.

## 📊 Módulos

### 1. Importação de NFe
- Validação de arquivos XML
- Extração de dados de produtos cárneos
- Registro automático no estoque

### 2. Gestão de Estoque
- Controle de entrada e saída
- Alertas de estoque baixo
- Histórico de movimentações

### 3. Sistema de Desossa
- Cálculo de rendimento por peça
- Geração automática de cortes
- Controle de perdas e aproveitamento

### 4. Licenciamento
- Validação online de licenças
- Controle de funcionalidades por plano
- Sistema de ativação/desativação

## 🔒 Segurança

- **Criptografia**: Dados sensíveis são criptografados
- **Validação**: Todas as entradas são validadas
- **Licenciamento**: Sistema robusto de controle de acesso
- **Backup**: Backup automático dos dados (configurável)

## 🧪 Testes

```bash
# Testes do frontend
npm test

# Testes do backend Rust
cd src-tauri && cargo test
```

## 📈 Performance

- **Banco Local**: SQLite para máxima performance
- **Cache Inteligente**: Cache de consultas frequentes
- **Lazy Loading**: Carregamento sob demanda
- **Otimização de Bundle**: Build otimizado para produção

## 🤝 Contribuição

1. Fork o projeto
2. Crie uma branch para sua feature (`git checkout -b feature/AmazingFeature`)
3. Commit suas mudanças (`git commit -m 'Add some AmazingFeature'`)
4. Push para a branch (`git push origin feature/AmazingFeature`)
5. Abra um Pull Request

## 📝 Licença

Este projeto está sob a licença MIT. Veja o arquivo [LICENSE](LICENSE) para mais detalhes.

## 📞 Suporte

- **Email**: suporte@desossapro.com
- **Documentação**: [docs.desossapro.com](https://docs.desossapro.com)
- **Issues**: [GitHub Issues](https://github.com/seu-usuario/desossa-pro/issues)

## 🎯 Roadmap

### Versão 1.1
- [ ] Módulo de Relatórios Avançados
- [ ] Sistema de Backup na Nuvem
- [ ] Integração com Balanças Digitais

### Versão 1.2
- [ ] App Mobile Companion
- [ ] API REST para Integrações
- [ ] Dashboard Web para Gestores

### Versão 2.0
- [ ] Inteligência Artificial para Previsão de Demanda
- [ ] Sistema Multi-filial
- [ ] Integração com ERPs

---

**DesossaPro** - Transformando a gestão de frigoríficos com tecnologia de ponta 🚀
