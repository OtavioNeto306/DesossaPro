use tauri::State;
use sqlx::SqlitePool;
use crate::services::{
    obter_resumo_estoque_completo, verificar_estoque_baixo, processar_saida_venda,
    ajustar_estoque_entrada, registrar_perda, require_valid_license
};
use crate::db::queries::{
    get_estoque_entrada as db_get_estoque_entrada, 
    get_estoque_cortes as db_get_estoque_cortes, 
    get_movimentacoes as db_get_movimentacoes
};
use anyhow::Result;

#[derive(serde::Serialize)]
pub struct EstoqueResumo {
    pub total_entrada_kg: f64,
    pub total_cortes_kg: f64,
    pub valor_total_estoque: f64,
    pub itens_entrada: i64,
    pub itens_cortes: i64,
}

#[derive(serde::Serialize)]
pub struct EstoqueItem {
    pub id: i64,
    pub produto: String,
    pub tipo_peca: Option<String>,
    pub quantidade_kg: f64,
    pub quantidade_disponivel: f64,
    pub valor_unitario: f64,
    pub fornecedor: Option<String>,
    pub data_entrada: String,
}

#[derive(serde::Serialize)]
pub struct CorteItem {
    pub id: i64,
    pub nome_corte: String,
    pub quantidade_kg: f64,
    pub quantidade_disponivel: f64,
    pub valor_unitario_estimado: f64,
    pub data_entrada: String,
}

#[derive(serde::Serialize)]
pub struct MovimentacaoItem {
    pub id: i64,
    pub tipo_movimentacao: String,
    pub produto: String,
    pub quantidade_kg: f64,
    pub valor_unitario: f64,
    pub observacoes: Option<String>,
    pub data_movimentacao: String,
}

#[derive(serde::Serialize)]
pub struct AlertaEstoque {
    pub tipo: String,
    pub id: i64,
    pub nome: String,
    pub quantidade_disponivel: f64,
}

#[tauri::command]
pub async fn get_resumo_estoque(
    pool: State<'_, SqlitePool>,
) -> Result<EstoqueResumo, String> {
    if let Err(e) = require_valid_license(&pool).await {
        return Err(format!("Erro de licença: {}", e));
    }

    match obter_resumo_estoque_completo(&pool).await {
        Ok(resumo) => Ok(EstoqueResumo {
            total_entrada_kg: resumo.total_entrada_kg,
            total_cortes_kg: resumo.total_cortes_kg,
            valor_total_estoque: resumo.valor_total_estoque,
            itens_entrada: resumo.itens_entrada,
            itens_cortes: resumo.itens_cortes,
        }),
        Err(e) => Err(format!("Erro ao obter resumo: {}", e)),
    }
}

#[tauri::command]
pub async fn get_estoque_entrada(
    pool: State<'_, SqlitePool>,
) -> Result<Vec<EstoqueItem>, String> {
    if let Err(e) = require_valid_license(&pool).await {
        return Err(format!("Erro de licença: {}", e));
    }

    match db_get_estoque_entrada(&pool).await {
        Ok(items) => {
            let estoque_items: Vec<EstoqueItem> = items
                .into_iter()
                .map(|item| EstoqueItem {
                    id: item.id,
                    produto: item.tipo_peca.clone().unwrap_or("Produto".to_string()),
                    tipo_peca: item.tipo_peca,
                    quantidade_kg: item.quantidade_kg,
                    quantidade_disponivel: item.quantidade_kg, // Assumindo que quantidade disponível = quantidade total
                    valor_unitario: if item.quantidade_kg > 0.0 { item.valor_total / item.quantidade_kg } else { 0.0 },
                    fornecedor: None, // Campo não disponível na EstoqueEntrada
                    data_entrada: item.data_entrada,
                })
                .collect();
            Ok(estoque_items)
        }
        Err(e) => Err(format!("Erro ao buscar estoque de entrada: {}", e)),
    }
}

#[tauri::command]
pub async fn get_estoque_cortes(
    pool: State<'_, SqlitePool>,
) -> Result<Vec<CorteItem>, String> {
    if let Err(e) = require_valid_license(&pool).await {
        return Err(format!("Erro de licença: {}", e));
    }

    match db_get_estoque_cortes(&pool).await {
        Ok(items) => {
            let corte_items: Vec<CorteItem> = items
                .into_iter()
                .map(|item| CorteItem {
                    id: item.id,
                    nome_corte: item.corte,
                    quantidade_kg: item.quantidade_kg,
                    quantidade_disponivel: item.quantidade_kg, // Assumindo que quantidade disponível = quantidade total
                    valor_unitario_estimado: item.custo_unitario,
                    data_entrada: item.data_geracao,
                })
                .collect();
            Ok(corte_items)
        }
        Err(e) => Err(format!("Erro ao buscar estoque de cortes: {}", e)),
    }
}

#[tauri::command]
pub async fn get_movimentacoes(
    _data_inicio: String,
    _data_fim: String,
    pool: State<'_, SqlitePool>,
) -> Result<Vec<MovimentacaoItem>, String> {
    if let Err(e) = require_valid_license(&pool).await {
        return Err(format!("Erro de licença: {}", e));
    }

    match db_get_movimentacoes(&pool).await {
        Ok(items) => {
            let movimentacao_items: Vec<MovimentacaoItem> = items
                .into_iter()
                .map(|item| MovimentacaoItem {
                    id: item.id,
                    tipo_movimentacao: item.tipo,
                    produto: item.referencia.unwrap_or_else(|| "N/A".to_string()),
                    quantidade_kg: 0.0, // Campo não disponível na struct Movimentacao
                    valor_unitario: item.valor,
                    observacoes: item.descricao,
                    data_movimentacao: item.data_movimento,
                })
                .collect();
            Ok(movimentacao_items)
        }
        Err(e) => Err(format!("Erro ao buscar movimentações: {}", e)),
    }
}

#[tauri::command]
pub async fn registrar_venda(
    corte_id: i64,
    quantidade_vendida: f64,
    valor_venda: f64,
    pool: State<'_, SqlitePool>,
) -> Result<String, String> {
    if let Err(e) = require_valid_license(&pool).await {
        return Err(format!("Erro de licença: {}", e));
    }

    match processar_saida_venda(&pool, corte_id, quantidade_vendida, valor_venda).await {
        Ok(_) => Ok("Venda registrada com sucesso".to_string()),
        Err(e) => Err(format!("Erro ao registrar venda: {}", e)),
    }
}

#[tauri::command]
pub async fn ajustar_estoque(
    entrada_id: i64,
    nova_quantidade: f64,
    motivo: String,
    pool: State<'_, SqlitePool>,
) -> Result<String, String> {
    if let Err(e) = require_valid_license(&pool).await {
        return Err(format!("Erro de licença: {}", e));
    }

    match ajustar_estoque_entrada(&pool, entrada_id, nova_quantidade, &motivo).await {
        Ok(_) => Ok("Estoque ajustado com sucesso".to_string()),
        Err(e) => Err(format!("Erro ao ajustar estoque: {}", e)),
    }
}

#[tauri::command]
pub async fn registrar_perda_estoque(
    tipo_item: String,
    item_id: i64,
    quantidade_perda: f64,
    motivo: String,
    pool: State<'_, SqlitePool>,
) -> Result<String, String> {
    if let Err(e) = require_valid_license(&pool).await {
        return Err(format!("Erro de licença: {}", e));
    }

    match registrar_perda(&pool, &tipo_item, item_id, quantidade_perda, &motivo).await {
        Ok(_) => Ok("Perda registrada com sucesso".to_string()),
        Err(e) => Err(format!("Erro ao registrar perda: {}", e)),
    }
}

#[tauri::command]
pub async fn get_alertas_estoque_baixo(
    limite_kg: f64,
    pool: State<'_, SqlitePool>,
) -> Result<Vec<AlertaEstoque>, String> {
    if let Err(e) = require_valid_license(&pool).await {
        return Err(format!("Erro de licença: {}", e));
    }

    match verificar_estoque_baixo(&pool, limite_kg).await {
        Ok(alertas) => {
            let alerta_items: Vec<AlertaEstoque> = alertas
                .into_iter()
                .map(|alerta| AlertaEstoque {
                    tipo: alerta.tipo,
                    id: alerta.id,
                    nome: alerta.nome,
                    quantidade_disponivel: alerta.quantidade_disponivel,
                })
                .collect();
            Ok(alerta_items)
        }
        Err(e) => Err(format!("Erro ao verificar alertas: {}", e)),
    }
}

// Comando temporário para debug - verificar dados no banco
#[tauri::command]
pub async fn debug_database_counts(
    pool: State<'_, SqlitePool>,
) -> Result<String, String> {
    let nfe_count = sqlx::query_scalar::<_, i64>("SELECT COUNT(*) FROM nfe_entradas")
        .fetch_one(pool.inner())
        .await
        .map_err(|e| format!("Erro ao contar NFEs: {}", e))?;

    let estoque_entrada_count = sqlx::query_scalar::<_, i64>("SELECT COUNT(*) FROM estoque_entrada")
        .fetch_one(pool.inner())
        .await
        .map_err(|e| format!("Erro ao contar estoque entrada: {}", e))?;

    let estoque_cortes_count = sqlx::query_scalar::<_, i64>("SELECT COUNT(*) FROM estoque_cortes")
        .fetch_one(pool.inner())
        .await
        .map_err(|e| format!("Erro ao contar estoque cortes: {}", e))?;

    let movimentacoes_count = sqlx::query_scalar::<_, i64>("SELECT COUNT(*) FROM movimentacoes")
        .fetch_one(pool.inner())
        .await
        .map_err(|e| format!("Erro ao contar movimentações: {}", e))?;

    let result = format!(
        "Contadores do banco:\n- NFEs: {}\n- Estoque Entrada: {}\n- Estoque Cortes: {}\n- Movimentações: {}",
        nfe_count, estoque_entrada_count, estoque_cortes_count, movimentacoes_count
    );

    Ok(result)
}