use anyhow::{Result, anyhow};
use sqlx::{SqlitePool, Row};
use crate::db::models::{CreateEstoqueCortes, CreateMovimentacao};
use crate::db::queries::{insert_estoque_cortes, insert_movimentacao, get_receitas_by_tipo_peca};
use crate::services::TipoMovimentacao;
use chrono::Utc;

#[derive(Debug)]
pub struct DesossaResult {
    pub tipo_peca: String,
    pub quantidade_original: f64,
    pub cortes_gerados: Vec<CorteGerado>,
    pub perda_total: f64,
    pub rendimento_total: f64,
}

#[derive(Debug)]
pub struct CorteGerado {
    pub nome_corte: String,
    pub quantidade_kg: f64,
    pub percentual_rendimento: f64,
    pub valor_estimado: f64,
}

pub async fn processar_desossa(
    pool: &SqlitePool,
    tipo_peca: &str,
    quantidade_kg: f64,
    valor_unitario: f64,
    origem_id: i64,
) -> Result<DesossaResult> {
    // Busca as receitas de desossa para o tipo de peça
    let receitas = get_receitas_by_tipo_peca(pool, tipo_peca).await?;
    if receitas.is_empty() {
        return Err(anyhow!("Receita de desossa não encontrada para: {}", tipo_peca));
    }

    let mut cortes_gerados = Vec::new();
    let mut quantidade_total_cortes = 0.0;

    // Calcula os cortes baseado nas receitas do banco de dados
    for receita in receitas {
        let quantidade_corte = quantidade_kg * (receita.percentual / 100.0);
        let valor_estimado = calcular_valor_corte(&receita.corte, quantidade_corte, valor_unitario);
        
        // Insere o corte no estoque
        let create_corte = CreateEstoqueCortes {
            id_entrada: Some(origem_id),
            corte: receita.corte.clone(),
            quantidade_kg: quantidade_corte,
            preco_venda: None,
            custo_unitario: valor_estimado / quantidade_corte,
            margem: None,
            data_geracao: Utc::now().format("%Y-%m-%d").to_string(),
        };

        let corte_id = insert_estoque_cortes(pool, create_corte).await?;

        // Registra a movimentação
        let movimentacao = CreateMovimentacao {
            tipo: TipoMovimentacao::EntradaDesossa.to_string(),
            descricao: Some(format!("Desossa de {} - {}% - {} kg", tipo_peca, receita.percentual, quantidade_corte)),
            data_movimento: Utc::now().format("%Y-%m-%d %H:%M:%S").to_string(),
            id_origem: Some(origem_id),
            referencia: Some(format!("DESOSSA_{}_{}", origem_id, corte_id)),
            valor: quantidade_corte * (valor_estimado / quantidade_corte),
        };

        insert_movimentacao(pool, movimentacao).await?;

        cortes_gerados.push(CorteGerado {
            nome_corte: receita.corte.clone(),
            quantidade_kg: quantidade_corte,
            percentual_rendimento: receita.percentual,
            valor_estimado,
        });

        quantidade_total_cortes += quantidade_corte;
    }

    let perda_total = quantidade_kg - quantidade_total_cortes;
    let rendimento_total = (quantidade_total_cortes / quantidade_kg) * 100.0;

    Ok(DesossaResult {
        tipo_peca: tipo_peca.to_string(),
        quantidade_original: quantidade_kg,
        cortes_gerados,
        perda_total,
        rendimento_total,
    })
}

fn get_cortes_por_tipo(tipo_peca: &str) -> Vec<(String, f64)> {
    match tipo_peca {
        "Dianteiro" => vec![
            ("Acém".to_string(), 25.0),
            ("Paleta".to_string(), 20.0),
            ("Braço".to_string(), 15.0),
            ("Costela".to_string(), 18.0),
            ("Pescoço".to_string(), 12.0),
            ("Osso".to_string(), 8.0),
        ],
        "Traseiro" => vec![
            ("Picanha".to_string(), 8.0),
            ("Alcatra".to_string(), 15.0),
            ("Coxão Mole".to_string(), 18.0),
            ("Coxão Duro".to_string(), 16.0),
            ("Patinho".to_string(), 12.0),
            ("Lagarto".to_string(), 10.0),
            ("Músculo".to_string(), 14.0),
            ("Osso".to_string(), 5.0),
        ],
        "Carcaça" => vec![
            ("Contrafilé".to_string(), 22.0),
            ("Filé Mignon".to_string(), 6.0),
            ("Fraldinha".to_string(), 8.0),
            ("Costela".to_string(), 25.0),
            ("Acém".to_string(), 20.0),
            ("Osso".to_string(), 15.0),
        ],
        _ => vec![],
    }
}

fn calcular_valor_corte(nome_corte: &str, quantidade_kg: f64, valor_base: f64) -> f64 {
    // Multiplicadores baseados no valor comercial de cada corte
    let multiplicador = match nome_corte {
        "Picanha" => 3.5,
        "Filé Mignon" => 4.0,
        "Contrafilé" => 2.8,
        "Alcatra" => 2.2,
        "Fraldinha" => 2.0,
        "Coxão Mole" => 1.8,
        "Patinho" => 1.6,
        "Acém" => 1.4,
        "Paleta" => 1.3,
        "Coxão Duro" => 1.2,
        "Braço" => 1.1,
        "Lagarto" => 1.0,
        "Músculo" => 0.9,
        "Costela" => 1.5,
        "Pescoço" => 0.8,
        "Osso" => 0.3,
        _ => 1.0,
    };

    quantidade_kg * valor_base * multiplicador
}

pub async fn calcular_rendimento_periodo(
    pool: &SqlitePool,
    data_inicio: &str,
    data_fim: &str,
) -> Result<Vec<RendimentoPeriodo>> {
    let query = r#"
        SELECT 
            ne.tipo_peca,
            SUM(ne.quantidade_kg) as quantidade_entrada,
            SUM(ec.quantidade_kg) as quantidade_cortes,
            COUNT(DISTINCT ne.id) as total_desossas,
            AVG((ec.quantidade_kg / ne.quantidade_kg) * 100) as rendimento_medio
        FROM nfe_entradas ne
        LEFT JOIN estoque_cortes ec ON ec.origem_desossa_id = ne.id
        WHERE ne.data_emissao BETWEEN ? AND ?
        GROUP BY ne.tipo_peca
    "#;

    let rows = sqlx::query(query)
        .bind(data_inicio)
        .bind(data_fim)
        .fetch_all(pool)
        .await?;

    let mut resultados = Vec::new();
    for row in rows {
        resultados.push(RendimentoPeriodo {
            tipo_peca: row.get("tipo_peca"),
            quantidade_entrada: row.get("quantidade_entrada"),
            quantidade_cortes: row.get("quantidade_cortes"),
            total_desossas: row.get("total_desossas"),
            rendimento_medio: row.get("rendimento_medio"),
        });
    }

    Ok(resultados)
}

#[derive(Debug)]
pub struct RendimentoPeriodo {
    pub tipo_peca: String,
    pub quantidade_entrada: f64,
    pub quantidade_cortes: f64,
    pub total_desossas: i64,
    pub rendimento_medio: f64,
}

pub async fn obter_margem_por_corte(
    pool: &SqlitePool,
    data_inicio: &str,
    data_fim: &str,
) -> Result<Vec<MargemCorte>> {
    let query = r#"
        SELECT 
            ec.nome_corte,
            SUM(ec.quantidade_kg) as quantidade_total,
            AVG(ec.valor_unitario_estimado) as valor_medio,
            COUNT(*) as total_entradas
        FROM estoque_cortes ec
        WHERE ec.data_entrada BETWEEN ? AND ?
        GROUP BY ec.nome_corte
        ORDER BY valor_medio DESC
    "#;

    let rows = sqlx::query(query)
        .bind(data_inicio)
        .bind(data_fim)
        .fetch_all(pool)
        .await?;

    let mut resultados = Vec::new();
    for row in rows {
        resultados.push(MargemCorte {
            nome_corte: row.get("nome_corte"),
            quantidade_total: row.get("quantidade_total"),
            valor_medio: row.get("valor_medio"),
            total_entradas: row.get("total_entradas"),
        });
    }

    Ok(resultados)
}

#[derive(Debug)]
pub struct MargemCorte {
    pub nome_corte: String,
    pub quantidade_total: f64,
    pub valor_medio: f64,
    pub total_entradas: i64,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_get_cortes_por_tipo() {
        let cortes_dianteiro = get_cortes_por_tipo("Dianteiro");
        assert!(!cortes_dianteiro.is_empty());
        
        let total_percentual: f64 = cortes_dianteiro.iter().map(|(_, p)| p).sum();
        assert!(total_percentual > 90.0 && total_percentual <= 100.0);
    }

    #[test]
    fn test_calcular_valor_corte() {
        let valor_picanha = calcular_valor_corte("Picanha", 1.0, 10.0);
        let valor_osso = calcular_valor_corte("Osso", 1.0, 10.0);
        
        assert!(valor_picanha > valor_osso);
    }
}