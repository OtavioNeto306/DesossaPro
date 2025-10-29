use tauri::State;
use sqlx::SqlitePool;
use crate::services::{
    processar_desossa, processar_saida_desossa, calcular_rendimento_periodo,
    obter_margem_por_corte, require_valid_license
};
use anyhow::Result;

#[derive(serde::Serialize)]
pub struct DesossaResult {
    pub tipo_peca: String,
    pub quantidade_original: f64,
    pub cortes_gerados: Vec<CorteGerado>,
    pub perda_total: f64,
    pub rendimento_total: f64,
}

#[derive(serde::Serialize)]
pub struct CorteGerado {
    pub nome_corte: String,
    pub quantidade_kg: f64,
    pub percentual_rendimento: f64,
    pub valor_estimado: f64,
}

#[derive(serde::Serialize)]
pub struct RendimentoPeriodo {
    pub tipo_peca: String,
    pub quantidade_entrada: f64,
    pub quantidade_cortes: f64,
    pub total_desossas: i64,
    pub rendimento_medio: f64,
}

#[derive(serde::Serialize)]
pub struct MargemCorte {
    pub nome_corte: String,
    pub quantidade_total: f64,
    pub valor_medio: f64,
    pub total_entradas: i64,
}

#[tauri::command]
pub async fn executar_desossa(
    entrada_id: i64,
    quantidade_kg: f64,
    tipo_peca: String,
    valor_unitario: f64,
    pool: State<'_, SqlitePool>,
) -> Result<DesossaResult, String> {
    if let Err(e) = require_valid_license(&pool).await {
        return Err(format!("Erro de licença: {}", e));
    }

    // Verifica se há quantidade suficiente e processa a saída do estoque
    if let Err(e) = processar_saida_desossa(&pool, entrada_id, quantidade_kg).await {
        return Err(format!("Erro ao processar saída do estoque: {}", e));
    }

    // Executa a desossa
    match processar_desossa(&pool, &tipo_peca, quantidade_kg, valor_unitario, entrada_id).await {
        Ok(resultado) => {
            let cortes_gerados: Vec<CorteGerado> = resultado
                .cortes_gerados
                .into_iter()
                .map(|corte| CorteGerado {
                    nome_corte: corte.nome_corte,
                    quantidade_kg: corte.quantidade_kg,
                    percentual_rendimento: corte.percentual_rendimento,
                    valor_estimado: corte.valor_estimado,
                })
                .collect();

            Ok(DesossaResult {
                tipo_peca: resultado.tipo_peca,
                quantidade_original: resultado.quantidade_original,
                cortes_gerados,
                perda_total: resultado.perda_total,
                rendimento_total: resultado.rendimento_total,
            })
        }
        Err(e) => Err(format!("Erro ao executar desossa: {}", e)),
    }
}

#[tauri::command]
pub async fn get_rendimento_periodo(
    data_inicio: String,
    data_fim: String,
    pool: State<'_, SqlitePool>,
) -> Result<Vec<RendimentoPeriodo>, String> {
    if let Err(e) = require_valid_license(&pool).await {
        return Err(format!("Erro de licença: {}", e));
    }

    match calcular_rendimento_periodo(&pool, &data_inicio, &data_fim).await {
        Ok(rendimentos) => {
            let rendimento_items: Vec<RendimentoPeriodo> = rendimentos
                .into_iter()
                .map(|item| RendimentoPeriodo {
                    tipo_peca: item.tipo_peca,
                    quantidade_entrada: item.quantidade_entrada,
                    quantidade_cortes: item.quantidade_cortes,
                    total_desossas: item.total_desossas,
                    rendimento_medio: item.rendimento_medio,
                })
                .collect();
            Ok(rendimento_items)
        }
        Err(e) => Err(format!("Erro ao calcular rendimento: {}", e)),
    }
}

#[tauri::command]
pub async fn get_margem_cortes(
    data_inicio: String,
    data_fim: String,
    pool: State<'_, SqlitePool>,
) -> Result<Vec<MargemCorte>, String> {
    if let Err(e) = require_valid_license(&pool).await {
        return Err(format!("Erro de licença: {}", e));
    }

    match obter_margem_por_corte(&pool, &data_inicio, &data_fim).await {
        Ok(margens) => {
            let margem_items: Vec<MargemCorte> = margens
                .into_iter()
                .map(|item| MargemCorte {
                    nome_corte: item.nome_corte,
                    quantidade_total: item.quantidade_total,
                    valor_medio: item.valor_medio,
                    total_entradas: item.total_entradas,
                })
                .collect();
            Ok(margem_items)
        }
        Err(e) => Err(format!("Erro ao obter margem por corte: {}", e)),
    }
}

#[derive(serde::Serialize)]
pub struct TiposPecaDisponiveis {
    pub tipos: Vec<TipoPeca>,
}

#[derive(serde::Serialize)]
pub struct TipoPeca {
    pub nome: String,
    pub cortes_esperados: Vec<CorteEsperado>,
}

#[derive(serde::Serialize)]
pub struct CorteEsperado {
    pub nome: String,
    pub percentual: f64,
}

#[tauri::command]
pub async fn get_tipos_peca_disponiveis() -> Result<TiposPecaDisponiveis, String> {
    let tipos = vec![
        TipoPeca {
            nome: "Dianteiro".to_string(),
            cortes_esperados: vec![
                CorteEsperado { nome: "Acém".to_string(), percentual: 25.0 },
                CorteEsperado { nome: "Paleta".to_string(), percentual: 20.0 },
                CorteEsperado { nome: "Braço".to_string(), percentual: 15.0 },
                CorteEsperado { nome: "Costela".to_string(), percentual: 18.0 },
                CorteEsperado { nome: "Pescoço".to_string(), percentual: 12.0 },
                CorteEsperado { nome: "Osso".to_string(), percentual: 8.0 },
            ],
        },
        TipoPeca {
            nome: "Traseiro".to_string(),
            cortes_esperados: vec![
                CorteEsperado { nome: "Picanha".to_string(), percentual: 8.0 },
                CorteEsperado { nome: "Alcatra".to_string(), percentual: 15.0 },
                CorteEsperado { nome: "Coxão Mole".to_string(), percentual: 18.0 },
                CorteEsperado { nome: "Coxão Duro".to_string(), percentual: 16.0 },
                CorteEsperado { nome: "Patinho".to_string(), percentual: 12.0 },
                CorteEsperado { nome: "Lagarto".to_string(), percentual: 10.0 },
                CorteEsperado { nome: "Músculo".to_string(), percentual: 14.0 },
                CorteEsperado { nome: "Osso".to_string(), percentual: 5.0 },
            ],
        },
        TipoPeca {
            nome: "Carcaça".to_string(),
            cortes_esperados: vec![
                CorteEsperado { nome: "Contrafilé".to_string(), percentual: 22.0 },
                CorteEsperado { nome: "Filé Mignon".to_string(), percentual: 6.0 },
                CorteEsperado { nome: "Fraldinha".to_string(), percentual: 8.0 },
                CorteEsperado { nome: "Costela".to_string(), percentual: 25.0 },
                CorteEsperado { nome: "Acém".to_string(), percentual: 20.0 },
                CorteEsperado { nome: "Osso".to_string(), percentual: 15.0 },
            ],
        },
    ];

    Ok(TiposPecaDisponiveis { tipos })
}

#[tauri::command]
pub async fn simular_desossa(
    tipo_peca: String,
    quantidade_kg: f64,
    valor_unitario: f64,
) -> Result<DesossaResult, String> {
    // Simula a desossa sem salvar no banco
    let cortes_gerados = match tipo_peca.as_str() {
        "Dianteiro" => vec![
            ("Acém", 25.0), ("Paleta", 20.0), ("Braço", 15.0),
            ("Costela", 18.0), ("Pescoço", 12.0), ("Osso", 8.0),
        ],
        "Traseiro" => vec![
            ("Picanha", 8.0), ("Alcatra", 15.0), ("Coxão Mole", 18.0),
            ("Coxão Duro", 16.0), ("Patinho", 12.0), ("Lagarto", 10.0),
            ("Músculo", 14.0), ("Osso", 5.0),
        ],
        "Carcaça" => vec![
            ("Contrafilé", 22.0), ("Filé Mignon", 6.0), ("Fraldinha", 8.0),
            ("Costela", 25.0), ("Acém", 20.0), ("Osso", 15.0),
        ],
        _ => return Err("Tipo de peça não reconhecido".to_string()),
    };

    let mut cortes_resultado = Vec::new();
    let mut quantidade_total_cortes = 0.0;

    for (nome_corte, percentual) in cortes_gerados {
        let quantidade_corte = quantidade_kg * (percentual / 100.0);
        let multiplicador = match nome_corte {
            "Picanha" => 3.5, "Filé Mignon" => 4.0, "Contrafilé" => 2.8,
            "Alcatra" => 2.2, "Fraldinha" => 2.0, "Coxão Mole" => 1.8,
            "Patinho" => 1.6, "Acém" => 1.4, "Paleta" => 1.3,
            "Coxão Duro" => 1.2, "Braço" => 1.1, "Lagarto" => 1.0,
            "Músculo" => 0.9, "Costela" => 1.5, "Pescoço" => 0.8,
            "Osso" => 0.3, _ => 1.0,
        };
        let valor_estimado = quantidade_corte * valor_unitario * multiplicador;

        cortes_resultado.push(CorteGerado {
            nome_corte: nome_corte.to_string(),
            quantidade_kg: quantidade_corte,
            percentual_rendimento: percentual,
            valor_estimado,
        });

        quantidade_total_cortes += quantidade_corte;
    }

    let perda_total = quantidade_kg - quantidade_total_cortes;
    let rendimento_total = (quantidade_total_cortes / quantidade_kg) * 100.0;

    Ok(DesossaResult {
        tipo_peca,
        quantidade_original: quantidade_kg,
        cortes_gerados: cortes_resultado,
        perda_total,
        rendimento_total,
    })
}