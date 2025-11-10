use sqlx::SqlitePool;
use anyhow::Result;
use crate::db::models::*;

// ===== QUERIES PARA NFE_ENTRADAS =====
pub async fn insert_nfe_entrada(pool: &SqlitePool, nfe: CreateNfeEntrada) -> Result<i64> {
    let result = sqlx::query(
        r#"
        INSERT INTO nfe_entradas 
        (chave_nfe, fornecedor, cnpj, produto, quantidade_kg, valor_unitario, valor_total, tipo_peca, data_emissao, arquivo_xml)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        "#
    )
    .bind(&nfe.chave_nfe)
    .bind(&nfe.fornecedor)
    .bind(&nfe.cnpj)
    .bind(&nfe.produto)
    .bind(nfe.quantidade_kg)
    .bind(nfe.valor_unitario)
    .bind(nfe.valor_total)
    .bind(&nfe.tipo_peca)
    .bind(&nfe.data_emissao)
    .bind(&nfe.arquivo_xml)
    .execute(pool)
    .await?;

    Ok(result.last_insert_rowid())
}

pub async fn get_nfe_entradas(pool: &SqlitePool) -> Result<Vec<NfeEntrada>> {
    let nfes = sqlx::query_as::<_, NfeEntrada>(
        "SELECT * FROM nfe_entradas ORDER BY data_emissao DESC"
    )
    .fetch_all(pool)
    .await?;

    Ok(nfes)
}

pub async fn get_nfe_by_id(pool: &SqlitePool, id: i64) -> Result<Option<NfeEntrada>> {
    let nfe = sqlx::query_as::<_, NfeEntrada>(
        "SELECT * FROM nfe_entradas WHERE id = ?"
    )
    .bind(id)
    .fetch_optional(pool)
    .await?;

    Ok(nfe)
}

pub async fn update_nfe_status(pool: &SqlitePool, id: i64, status: &str) -> Result<()> {
    sqlx::query("UPDATE nfe_entradas SET status = ? WHERE id = ?")
        .bind(status)
        .bind(id)
        .execute(pool)
        .await?;

    Ok(())
}

// ===== QUERIES PARA ESTOQUE_ENTRADA =====
pub async fn insert_estoque_entrada(pool: &SqlitePool, estoque: CreateEstoqueEntrada) -> Result<i64> {
    let result = sqlx::query(
        r#"
        INSERT INTO estoque_entrada 
        (id_nfe, tipo_peca, quantidade_kg, valor_total, data_entrada)
        VALUES (?, ?, ?, ?, ?)
        "#
    )
    .bind(estoque.id_nfe)
    .bind(estoque.tipo_peca.as_deref())
    .bind(estoque.quantidade_kg)
    .bind(estoque.valor_total)
    .bind(&estoque.data_entrada)
    .execute(pool)
    .await?;

    Ok(result.last_insert_rowid())
}

pub async fn get_estoque_entrada(pool: &SqlitePool) -> Result<Vec<EstoqueEntrada>> {
    let estoque = sqlx::query_as::<_, EstoqueEntrada>(
        "SELECT * FROM estoque_entrada ORDER BY data_entrada DESC"
    )
    .fetch_all(pool)
    .await?;

    Ok(estoque)
}

pub async fn get_estoque_entrada_by_id(pool: &SqlitePool, id: i64) -> Result<Option<EstoqueEntrada>> {
    let estoque = sqlx::query_as::<_, EstoqueEntrada>(
        "SELECT * FROM estoque_entrada WHERE id = ?"
    )
    .bind(id)
    .fetch_optional(pool)
    .await?;

    Ok(estoque)
}

// ===== QUERIES PARA RECEITAS_DESOSSA =====
pub async fn get_receitas_by_tipo_peca(pool: &SqlitePool, tipo_peca: &str) -> Result<Vec<ReceitaDesossa>> {
    let receitas = sqlx::query_as::<_, ReceitaDesossa>(
        "SELECT * FROM receitas_desossa WHERE tipo_peca = ? ORDER BY percentual DESC"
    )
    .bind(tipo_peca)
    .fetch_all(pool)
    .await?;

    Ok(receitas)
}

pub async fn get_all_receitas(pool: &SqlitePool) -> Result<Vec<ReceitaDesossa>> {
    let receitas = sqlx::query_as::<_, ReceitaDesossa>(
        "SELECT * FROM receitas_desossa ORDER BY tipo_peca, percentual DESC"
    )
    .fetch_all(pool)
    .await?;

    Ok(receitas)
}

// ===== QUERIES PARA ESTOQUE_CORTES =====
pub async fn insert_estoque_cortes(pool: &SqlitePool, cortes: CreateEstoqueCortes) -> Result<i64> {
    let result = sqlx::query(
        r#"
        INSERT INTO estoque_cortes 
        (id_entrada, corte, quantidade_kg, preco_venda, custo_unitario, margem, data_geracao)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        "#
    )
    .bind(cortes.id_entrada)
    .bind(&cortes.corte)
    .bind(cortes.quantidade_kg)
    .bind(cortes.preco_venda)
    .bind(cortes.custo_unitario)
    .bind(cortes.margem)
    .bind(&cortes.data_geracao)
    .execute(pool)
    .await?;

    Ok(result.last_insert_rowid())
}

pub async fn get_estoque_cortes(pool: &SqlitePool) -> Result<Vec<EstoqueCortes>> {
    let cortes = sqlx::query_as::<_, EstoqueCortes>(
        "SELECT * FROM estoque_cortes ORDER BY data_geracao DESC"
    )
    .fetch_all(pool)
    .await?;

    Ok(cortes)
}

pub async fn get_estoque_cortes_by_entrada(pool: &SqlitePool, id_entrada: i64) -> Result<Vec<EstoqueCortes>> {
    let cortes = sqlx::query_as::<_, EstoqueCortes>(
        "SELECT * FROM estoque_cortes WHERE id_entrada = ? ORDER BY quantidade_kg DESC"
    )
    .bind(id_entrada)
    .fetch_all(pool)
    .await?;

    Ok(cortes)
}

// ===== QUERIES PARA MOVIMENTAÇÕES =====
pub async fn insert_movimentacao(pool: &SqlitePool, mov: CreateMovimentacao) -> Result<i64> {
    let result = sqlx::query(
        r#"
        INSERT INTO movimentacoes 
        (tipo, descricao, data_movimento, id_origem, referencia, valor)
        VALUES (?, ?, ?, ?, ?, ?)
        "#
    )
    .bind(&mov.tipo)
    .bind(&mov.descricao)
    .bind(&mov.data_movimento)
    .bind(mov.id_origem)
    .bind(&mov.referencia)
    .bind(mov.valor)
    .execute(pool)
    .await?;

    Ok(result.last_insert_rowid())
}

pub async fn get_movimentacoes(pool: &SqlitePool) -> Result<Vec<Movimentacao>> {
    let movimentacoes = sqlx::query_as::<_, Movimentacao>(
        "SELECT * FROM movimentacoes ORDER BY data_movimento DESC"
    )
    .fetch_all(pool)
    .await?;

    Ok(movimentacoes)
}

pub async fn get_movimentacoes_by_tipo(pool: &SqlitePool, tipo: &str) -> Result<Vec<Movimentacao>> {
    let movimentacoes = sqlx::query_as::<_, Movimentacao>(
        "SELECT * FROM movimentacoes WHERE tipo = ? ORDER BY data_movimento DESC"
    )
    .bind(tipo)
    .fetch_all(pool)
    .await?;

    Ok(movimentacoes)
}

// ===== QUERIES PARA RELATÓRIOS =====
pub async fn get_resumo_estoque(pool: &SqlitePool) -> Result<Vec<(String, f64, f64)>> {
    let resumo = sqlx::query_as::<_, (String, f64, f64)>(
        r#"
        SELECT 
            corte,
            SUM(quantidade_kg) as total_kg,
            AVG(COALESCE(preco_venda, 0)) as preco_medio
        FROM estoque_cortes 
        GROUP BY corte 
        ORDER BY total_kg DESC
        "#
    )
    .fetch_all(pool)
    .await?;

    Ok(resumo)
}

pub async fn get_rendimento_por_tipo(pool: &SqlitePool) -> Result<Vec<(String, f64, f64, f64)>> {
    let rendimento = sqlx::query_as::<_, (String, f64, f64, f64)>(
        r#"
        SELECT 
            ee.tipo_peca,
            SUM(ee.quantidade_kg) as peso_entrada,
            SUM(ec.quantidade_kg) as peso_cortes,
            (SUM(ec.quantidade_kg) / SUM(ee.quantidade_kg)) * 100 as rendimento_pct
        FROM estoque_entrada ee
        LEFT JOIN estoque_cortes ec ON ee.id = ec.id_entrada
        WHERE ee.tipo_peca IS NOT NULL
        GROUP BY ee.tipo_peca
        ORDER BY rendimento_pct DESC
        "#
    )
    .fetch_all(pool)
    .await?;

    Ok(rendimento)
}

pub async fn get_margem_por_corte(pool: &SqlitePool) -> Result<Vec<(String, f64, f64, f64)>> {
    let margem = sqlx::query_as::<_, (String, f64, f64, f64)>(
        r#"
        SELECT 
            corte,
            AVG(custo_unitario) as custo_medio,
            AVG(COALESCE(preco_venda, 0)) as preco_medio,
            AVG(COALESCE(margem, 0)) as margem_media
        FROM estoque_cortes 
        WHERE preco_venda > 0
        GROUP BY corte 
        ORDER BY margem_media DESC
        "#
    )
    .fetch_all(pool)
    .await?;

    Ok(margem)
}