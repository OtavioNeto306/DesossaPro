use sqlx::{SqlitePool, migrate::MigrateDatabase, Sqlite};
use anyhow::Result;


pub mod models;
pub mod queries;

pub async fn init_database() -> Result<SqlitePool> {
    let database_url = "sqlite:desossapro.db?mode=rwc";
    
    // Cria o banco se não existir
    if !Sqlite::database_exists("sqlite:desossapro.db").await.unwrap_or(false) {
        println!("Criando banco de dados...");
        match Sqlite::create_database("sqlite:desossapro.db").await {
            Ok(_) => println!("Banco de dados criado com sucesso."),
            Err(error) => {
                eprintln!("Erro ao criar banco: {}", error);
                return Err(error.into());
            }
        }
    }

    // Conecta ao banco com configurações otimizadas
    let pool = SqlitePool::connect_with(
        sqlx::sqlite::SqliteConnectOptions::new()
            .filename("desossapro.db")
            .create_if_missing(true)
            .journal_mode(sqlx::sqlite::SqliteJournalMode::Wal)
            .synchronous(sqlx::sqlite::SqliteSynchronous::Normal)
            .busy_timeout(std::time::Duration::from_secs(30))
    ).await?;
    
    // Executa as migrações
    create_tables(&pool).await?;
    
    // Insere dados iniciais
    insert_initial_data(&pool).await?;
    
    Ok(pool)
}

async fn create_tables(pool: &SqlitePool) -> Result<()> {
    // Tabela de licenças
    sqlx::query(
        r#"
        CREATE TABLE IF NOT EXISTS licencas (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            chave TEXT UNIQUE NOT NULL,
            empresa TEXT,
            validade DATE,
            status TEXT DEFAULT 'ativa',
            ultima_sincronizacao DATETIME,
            chave_licenca TEXT,
            machine_id TEXT,
            data_expiracao TEXT,
            max_usuarios INTEGER DEFAULT 1,
            recursos_habilitados TEXT,
            ativa BOOLEAN DEFAULT 1,
            ultima_validacao TEXT
        )
        "#,
    )
    .execute(pool)
    .await?;

    // Tabela de NF-e importadas
    sqlx::query(
        r#"
        CREATE TABLE IF NOT EXISTS nfe_entradas (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            chave_nfe TEXT UNIQUE NOT NULL,
            fornecedor TEXT NOT NULL,
            cnpj TEXT NOT NULL,
            produto TEXT NOT NULL,
            quantidade_kg REAL,
            valor_unitario REAL,
            valor_total REAL,
            tipo_peca TEXT,
            data_emissao TEXT,
            arquivo_xml TEXT,
            status TEXT DEFAULT 'pendente'
        )
        "#,
    )
    .execute(pool)
    .await?;

    // Tabela de receitas de desossa
    sqlx::query(
        r#"
        CREATE TABLE IF NOT EXISTS receitas_desossa (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            tipo_peca TEXT NOT NULL,
            corte TEXT NOT NULL,
            percentual REAL NOT NULL
        )
        "#,
    )
    .execute(pool)
    .await?;

    // Tabela de estoque de peças brutas
    sqlx::query(
        r#"
        CREATE TABLE IF NOT EXISTS estoque_entrada (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            id_nfe INTEGER,
            tipo_peca TEXT,
            quantidade_kg REAL,
            valor_total REAL,
            data_entrada TEXT,
            FOREIGN KEY (id_nfe) REFERENCES nfe_entradas(id)
        )
        "#,
    )
    .execute(pool)
    .await?;

    // Tabela de cortes gerados pela desossa
    sqlx::query(
        r#"
        CREATE TABLE IF NOT EXISTS estoque_cortes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            id_entrada INTEGER,
            corte TEXT,
            quantidade_kg REAL,
            preco_venda REAL,
            custo_unitario REAL,
            margem REAL,
            data_geracao TEXT,
            FOREIGN KEY (id_entrada) REFERENCES estoque_entrada(id)
        )
        "#,
    )
    .execute(pool)
    .await?;

    // Tabela de movimentações de estoque
    sqlx::query(
        r#"
        CREATE TABLE IF NOT EXISTS movimentacoes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            tipo TEXT,
            descricao TEXT,
            data_movimento TEXT,
            id_origem INTEGER,
            referencia TEXT,
            valor REAL
        )
        "#,
    )
    .execute(pool)
    .await?;

    println!("Tabelas criadas com sucesso!");
    Ok(())
}

async fn insert_initial_data(pool: &SqlitePool) -> Result<()> {
    // Verifica se já existem receitas de desossa
    let count: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM receitas_desossa")
        .fetch_one(pool)
        .await?;

    if count.0 == 0 {
        // Receitas para Dianteiro
        let receitas_dianteiro = vec![
            ("Dianteiro", "Acém", 0.208),
            ("Dianteiro", "Costela", 0.18),
            ("Dianteiro", "Paleta", 0.15),
            ("Dianteiro", "Braço", 0.12),
            ("Dianteiro", "Pescoço", 0.08),
            ("Dianteiro", "Osso", 0.10),
            ("Dianteiro", "Aparas", 0.152),
        ];

        // Receitas para Traseiro
        let receitas_traseiro = vec![
            ("Traseiro", "Picanha", 0.156),
            ("Traseiro", "Alcatra", 0.14),
            ("Traseiro", "Coxão Mole", 0.13),
            ("Traseiro", "Coxão Duro", 0.12),
            ("Traseiro", "Patinho", 0.11),
            ("Traseiro", "Lagarto", 0.08),
            ("Traseiro", "Músculo", 0.07),
            ("Traseiro", "Osso", 0.12),
            ("Traseiro", "Aparas", 0.084),
        ];

        // Receitas para Carcaça
        let receitas_carcaca = vec![
            ("Carcaça", "Contrafilé", 0.12),
            ("Carcaça", "Filé Mignon", 0.04),
            ("Carcaça", "Fraldinha", 0.08),
            ("Carcaça", "Costela", 0.25),
            ("Carcaça", "Acém", 0.15),
            ("Carcaça", "Picanha", 0.08),
            ("Carcaça", "Alcatra", 0.07),
            ("Carcaça", "Osso", 0.15),
            ("Carcaça", "Aparas", 0.106),
        ];

        // Insere todas as receitas
        for (tipo_peca, corte, percentual) in receitas_dianteiro.into_iter()
            .chain(receitas_traseiro.into_iter())
            .chain(receitas_carcaca.into_iter()) {
            sqlx::query(
                "INSERT INTO receitas_desossa (tipo_peca, corte, percentual) VALUES (?, ?, ?)"
            )
            .bind(tipo_peca)
            .bind(corte)
            .bind(percentual)
            .execute(pool)
            .await?;
        }

        println!("Receitas de desossa inseridas com sucesso!");
    }

    // Inicializa licença básica de desenvolvimento se não existir
    let license_count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM licencas")
        .fetch_one(pool)
        .await?;

    if license_count == 0 {
        let basic_features = serde_json::to_string(&vec![
            "xml_import",
            "desossa",
            "estoque_avancado",
            "relatorios"
        ])?;

        sqlx::query(
            r#"
            INSERT INTO licencas (
                chave, empresa, status, chave_licenca, machine_id,
                max_usuarios, recursos_habilitados, ativa
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            "#
        )
        .bind("dev_license_key_123456")
        .bind("Desenvolvimento")
        .bind("ativa")
        .bind("dev_license_key_123456")
        .bind("dev-machine-001")
        .bind(1)
        .bind(&basic_features)
        .bind(true)
        .execute(pool)
        .await?;

        println!("Licença básica de desenvolvimento inicializada!");
    }

    Ok(())
}