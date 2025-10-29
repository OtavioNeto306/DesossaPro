use anyhow::{Result, anyhow};
use sqlx::{SqlitePool, Row};
use crate::db::models::{CreateEstoqueEntrada, CreateMovimentacao};
use crate::db::queries::{
    insert_estoque_entrada, get_estoque_entrada_by_id, insert_movimentacao,
    get_resumo_estoque
};
use chrono::Utc;

#[derive(Debug)]
pub struct ResumoEstoque {
    pub total_entrada_kg: f64,
    pub total_cortes_kg: f64,
    pub valor_total_estoque: f64,
    pub itens_entrada: i64,
    pub itens_cortes: i64,
}

#[derive(Debug)]
pub struct MovimentacaoEstoque {
    pub tipo: TipoMovimentacao,
    pub produto: String,
    pub quantidade_kg: f64,
    pub valor_unitario: f64,
    pub observacoes: Option<String>,
}

#[derive(Debug)]
pub enum TipoMovimentacao {
    EntradaNfe,
    SaidaDesossa,
    EntradaDesossa,
    SaidaVenda,
    AjusteEstoque,
    Perda,
}

impl TipoMovimentacao {
    pub fn to_string(&self) -> String {
        match self {
            TipoMovimentacao::EntradaNfe => "ENTRADA_NFE".to_string(),
            TipoMovimentacao::SaidaDesossa => "SAIDA_DESOSSA".to_string(),
            TipoMovimentacao::EntradaDesossa => "ENTRADA_DESOSSA".to_string(),
            TipoMovimentacao::SaidaVenda => "SAIDA_VENDA".to_string(),
            TipoMovimentacao::AjusteEstoque => "AJUSTE_ESTOQUE".to_string(),
            TipoMovimentacao::Perda => "PERDA".to_string(),
        }
    }
}

pub async fn registrar_entrada_nfe(
    pool: &SqlitePool,
    entrada: CreateEstoqueEntrada,
) -> Result<i64> {
    // Captura valores antes do move
    let tipo_peca = entrada.tipo_peca.clone().unwrap_or("Produto".to_string());
    let quantidade_kg = entrada.quantidade_kg;
    let valor_total = entrada.valor_total;

    // Insere no estoque de entrada
    let entrada_id = insert_estoque_entrada(pool, entrada).await?;

    // Registra a movimentação
    let movimentacao = CreateMovimentacao {
        tipo: TipoMovimentacao::EntradaNfe.to_string(),
        descricao: Some(format!("Entrada via NFe: {} - {}", 
            tipo_peca,
            quantidade_kg
        )),
        data_movimento: Utc::now().format("%Y-%m-%d %H:%M:%S").to_string(),
        id_origem: Some(entrada_id),
        referencia: Some(format!("NFE_ENTRADA_{}", entrada_id)),
        valor: valor_total,
    };

    insert_movimentacao(pool, movimentacao).await?;

    Ok(entrada_id)
}

pub async fn processar_saida_desossa(
    pool: &SqlitePool,
    entrada_id: i64,
    quantidade_utilizada: f64,
) -> Result<()> {
    // Busca o item do estoque de entrada
    let mut entrada = get_estoque_entrada_by_id(pool, entrada_id).await?
        .ok_or_else(|| anyhow!("Item de estoque não encontrado"))?;

    // Verifica se há quantidade suficiente
    if entrada.quantidade_kg < quantidade_utilizada {
        return Err(anyhow!(
            "Quantidade insuficiente. Disponível: {:.2}kg, Solicitado: {:.2}kg",
            entrada.quantidade_kg,
            quantidade_utilizada
        ));
    }

    // Atualiza a quantidade disponível no banco
    sqlx::query(
        "UPDATE estoque_entrada SET quantidade_kg = quantidade_kg - ? WHERE id = ?"
    )
    .bind(quantidade_utilizada)
    .bind(entrada_id)
    .execute(pool)
    .await?;

    // Registra a movimentação de saída
    let movimentacao = CreateMovimentacao {
        tipo: TipoMovimentacao::SaidaDesossa.to_string(),
        descricao: Some(format!("Saída para desossa - {} kg", quantidade_utilizada)),
        data_movimento: Utc::now().format("%Y-%m-%d %H:%M:%S").to_string(),
        id_origem: Some(entrada_id),
        referencia: Some(format!("DESOSSA_{}", entrada_id)),
        valor: quantidade_utilizada * (entrada.valor_total / entrada.quantidade_kg),
    };

    insert_movimentacao(pool, movimentacao).await?;

    Ok(())
}

pub async fn processar_saida_venda(
    pool: &SqlitePool,
    corte_id: i64,
    quantidade_vendida: f64,
    valor_venda: f64,
) -> Result<()> {
    // Busca o item do estoque de cortes
    let corte = sqlx::query_as::<_, (i64, String, f64, f64)>(
        "SELECT id, corte, quantidade_kg, custo_unitario FROM estoque_cortes WHERE id = ?"
    )
    .bind(corte_id)
    .fetch_optional(pool)
    .await?
    .ok_or_else(|| anyhow!("Corte não encontrado no estoque"))?;

    // Verifica se há quantidade suficiente
    if corte.2 < quantidade_vendida {
        return Err(anyhow!(
            "Quantidade insuficiente. Disponível: {:.2}kg, Solicitado: {:.2}kg",
            corte.2,
            quantidade_vendida
        ));
    }

    // Atualiza a quantidade no banco
    sqlx::query(
        "UPDATE estoque_cortes SET quantidade_kg = quantidade_kg - ? WHERE id = ?"
    )
    .bind(quantidade_vendida)
    .bind(corte_id)
    .execute(pool)
    .await?;

    // Registra a movimentação de saída
    let movimentacao = CreateMovimentacao {
        tipo: TipoMovimentacao::SaidaVenda.to_string(),
        descricao: Some(format!("Venda de {} - {} kg - Valor total: R$ {:.2}", 
            corte.1, quantidade_vendida, valor_venda)),
        data_movimento: Utc::now().format("%Y-%m-%d %H:%M:%S").to_string(),
        id_origem: Some(corte_id),
        referencia: Some(format!("VENDA_{}", corte_id)),
        valor: valor_venda,
    };

    insert_movimentacao(pool, movimentacao).await?;

    Ok(())
}

pub async fn ajustar_estoque_entrada(
    pool: &SqlitePool,
    entrada_id: i64,
    nova_quantidade: f64,
    motivo: &str,
) -> Result<()> {
    // Busca o item atual
    let entrada = get_estoque_entrada_by_id(pool, entrada_id).await?
        .ok_or_else(|| anyhow!("Item de estoque não encontrado"))?;

    let quantidade_anterior = entrada.quantidade_kg;
    let diferenca = nova_quantidade - quantidade_anterior;

    // Atualiza a quantidade no banco
    sqlx::query(
        "UPDATE estoque_entrada SET quantidade_kg = ? WHERE id = ?"
    )
    .bind(nova_quantidade)
    .bind(entrada_id)
    .execute(pool)
    .await?;

    // Registra a movimentação de ajuste
    let movimentacao = CreateMovimentacao {
        tipo: TipoMovimentacao::AjusteEstoque.to_string(),
        descricao: Some(format!(
            "Ajuste: {:.2}kg → {:.2}kg ({}{}). Motivo: {}",
            quantidade_anterior,
            nova_quantidade,
            if diferenca > 0.0 { "+" } else { "" },
            diferenca,
            motivo
        )),
        data_movimento: Utc::now().format("%Y-%m-%d %H:%M:%S").to_string(),
        id_origem: Some(entrada_id),
        referencia: Some(format!("AJUSTE_{}", entrada_id)),
        valor: diferenca.abs() * (entrada.valor_total / entrada.quantidade_kg),
    };

    insert_movimentacao(pool, movimentacao).await?;

    Ok(())
}

pub async fn registrar_perda(
    pool: &SqlitePool,
    tipo_item: &str, // "entrada" ou "corte"
    item_id: i64,
    quantidade_perda: f64,
    motivo: &str,
) -> Result<()> {
    match tipo_item {
        "entrada" => {
            let entrada = get_estoque_entrada_by_id(pool, item_id).await?
                .ok_or_else(|| anyhow!("Item de estoque não encontrado"))?;

            if entrada.quantidade_kg < quantidade_perda {
                return Err(anyhow!("Quantidade de perda maior que disponível"));
            }

            // Atualiza a quantidade no banco
            sqlx::query(
                "UPDATE estoque_entrada SET quantidade_kg = quantidade_kg - ? WHERE id = ?"
            )
            .bind(quantidade_perda)
            .bind(item_id)
            .execute(pool)
            .await?;

            let movimentacao = CreateMovimentacao {
                tipo: TipoMovimentacao::Perda.to_string(),
                descricao: Some(format!("Perda: {} - {} kg - {}", 
                    entrada.tipo_peca.clone().unwrap_or_default(), 
                    quantidade_perda, 
                    motivo)),
                data_movimento: Utc::now().format("%Y-%m-%d %H:%M:%S").to_string(),
                id_origem: Some(item_id),
                referencia: Some(format!("PERDA_ENTRADA_{}", item_id)),
                valor: quantidade_perda * (entrada.valor_total / entrada.quantidade_kg),
            };

            insert_movimentacao(pool, movimentacao).await?;
        }
        "corte" => {
            // Verifica se o corte existe e tem quantidade suficiente
            let corte = sqlx::query_as::<_, (i64, String, f64, f64)>(
                "SELECT id, corte, quantidade_kg, custo_unitario FROM estoque_cortes WHERE id = ?"
            )
            .bind(item_id)
            .fetch_optional(pool)
            .await?
            .ok_or_else(|| anyhow!("Corte não encontrado no estoque"))?;

            if corte.2 < quantidade_perda {
                return Err(anyhow!("Quantidade de perda maior que disponível"));
            }

            // Atualiza a quantidade no banco
            sqlx::query(
                "UPDATE estoque_cortes SET quantidade_kg = quantidade_kg - ? WHERE id = ?"
            )
            .bind(quantidade_perda)
            .bind(item_id)
            .execute(pool)
            .await?;

            let movimentacao = CreateMovimentacao {
                tipo: TipoMovimentacao::Perda.to_string(),
                descricao: Some(format!("Perda: {} - {} kg - {}", 
                    corte.1, 
                    quantidade_perda, 
                    motivo)),
                data_movimento: Utc::now().format("%Y-%m-%d %H:%M:%S").to_string(),
                id_origem: Some(item_id),
                referencia: Some(format!("PERDA_CORTE_{}", item_id)),
                valor: quantidade_perda * corte.3,
            };

            insert_movimentacao(pool, movimentacao).await?;
        }
        _ => return Err(anyhow!("Tipo de item inválido: {}", tipo_item)),
    }

    Ok(())
}

pub async fn obter_resumo_estoque_completo(pool: &SqlitePool) -> Result<ResumoEstoque> {
    let resumo_cortes = get_resumo_estoque(pool).await?;
    
    // Calcula totais dos cortes
    let total_cortes_kg: f64 = resumo_cortes.iter().map(|(_, kg, _)| kg).sum();
    let valor_total_cortes: f64 = resumo_cortes.iter().map(|(_, kg, preco)| kg * preco).sum();
    
    // Busca dados de entrada
    let query_entrada = "SELECT SUM(quantidade_kg) as total_kg, COUNT(*) as total_itens FROM estoque_entrada";
    let row_entrada = sqlx::query(query_entrada).fetch_one(pool).await?;
    let total_entrada_kg: f64 = row_entrada.get::<Option<f64>, _>("total_kg").unwrap_or(0.0);
    let itens_entrada: i64 = row_entrada.get::<i64, _>("total_itens");

    Ok(ResumoEstoque {
        total_entrada_kg,
        total_cortes_kg,
        valor_total_estoque: valor_total_cortes,
        itens_entrada,
        itens_cortes: resumo_cortes.len() as i64,
    })
}

pub async fn verificar_estoque_baixo(
    pool: &SqlitePool,
    limite_kg: f64,
) -> Result<Vec<AlertaEstoque>> {
    let query_entrada = r#"
        SELECT 'entrada' as tipo, id, produto as nome, quantidade_disponivel
        FROM estoque_entrada
        WHERE quantidade_disponivel <= ? AND quantidade_disponivel > 0
    "#;

    let query_cortes = r#"
        SELECT 'corte' as tipo, id, nome_corte as nome, quantidade_disponivel
        FROM estoque_cortes
        WHERE quantidade_disponivel <= ? AND quantidade_disponivel > 0
    "#;

    let mut alertas = Vec::new();

    // Verifica estoque de entrada
    let rows_entrada = sqlx::query(query_entrada)
        .bind(limite_kg)
        .fetch_all(pool)
        .await?;

    for row in rows_entrada {
        alertas.push(AlertaEstoque {
            tipo: row.get("tipo"),
            id: row.get("id"),
            nome: row.get("nome"),
            quantidade_disponivel: row.get("quantidade_disponivel"),
        });
    }

    // Verifica estoque de cortes
    let rows_cortes = sqlx::query(query_cortes)
        .bind(limite_kg)
        .fetch_all(pool)
        .await?;

    for row in rows_cortes {
        alertas.push(AlertaEstoque {
            tipo: row.get("tipo"),
            id: row.get("id"),
            nome: row.get("nome"),
            quantidade_disponivel: row.get("quantidade_disponivel"),
        });
    }

    Ok(alertas)
}

#[derive(Debug)]
pub struct AlertaEstoque {
    pub tipo: String,
    pub id: i64,
    pub nome: String,
    pub quantidade_disponivel: f64,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_tipo_movimentacao_to_string() {
        assert_eq!(TipoMovimentacao::EntradaNfe.to_string(), "ENTRADA_NFE");
        assert_eq!(TipoMovimentacao::SaidaVenda.to_string(), "SAIDA_VENDA");
    }
}