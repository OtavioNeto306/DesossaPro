use tauri::State;
use sqlx::SqlitePool;
use crate::services::{parse_xml_file, convert_to_create_nfe, registrar_entrada_nfe};
use crate::db::queries::insert_nfe_entrada;
use crate::db::models::CreateEstoqueEntrada;
use anyhow::Result;

#[derive(serde::Serialize)]
pub struct ImportResult {
    pub success: bool,
    pub message: String,
    pub items_imported: usize,
    pub total_value: f64,
    pub total_weight: f64,
}

#[tauri::command]
pub async fn import_xml_file(
    file_path: String,
    pool: State<'_, SqlitePool>,
) -> Result<ImportResult, String> {
    println!("🔍 DEBUG: Iniciando importação XML do arquivo: {}", file_path);
    
    // Verifica licença
    println!("🔍 DEBUG: Verificando licença...");
    if let Err(e) = crate::services::require_valid_license(&pool).await {
        println!("❌ DEBUG: Erro de licença: {}", e);
        return Err(format!("Erro de licença: {}", e));
    }
    println!("✅ DEBUG: Licença válida!");

    match import_xml_internal(&pool, &file_path).await {
        Ok(result) => {
            println!("✅ DEBUG: Importação concluída: {} itens", result.items_imported);
            Ok(result)
        },
        Err(e) => {
            println!("❌ DEBUG: Erro na importação: {}", e);
            Err(format!("Erro ao importar XML: {}", e))
        },
    }
}

async fn import_xml_internal(
    pool: &SqlitePool,
    file_path: &str,
) -> Result<ImportResult> {
    println!("🔍 DEBUG: Fazendo parse do arquivo XML...");
    // Parse do arquivo XML
    let parsed_items = parse_xml_file(file_path)?;
    println!("🔍 DEBUG: Parse concluído! {} itens encontrados", parsed_items.len());
    
    let mut items_imported = 0;
    let mut total_value = 0.0;
    let mut total_weight = 0.0;
    let mut errors = Vec::new();

    for (index, parsed_item) in parsed_items.iter().enumerate() {
        println!("🔍 DEBUG: Processando item {} - Tipo: {}, Quantidade: {}kg", 
                 index + 1, parsed_item.tipo_peca, parsed_item.quantidade_kg);
        
        // Converte para CreateNfeEntrada
        let nfe_entrada = convert_to_create_nfe(
            parsed_item.clone(),
            Some(file_path.to_string()),
        );

        // Insere na tabela nfe_entradas
        println!("🔍 DEBUG: Inserindo NFe na tabela...");
        match insert_nfe_entrada(pool, nfe_entrada.clone()).await {
            Ok(_) => {
                println!("✅ DEBUG: NFe inserida com sucesso!");
                // Cria entrada no estoque
                let estoque_entrada = CreateEstoqueEntrada {
                    id_nfe: None, // Será preenchido após inserir a NFe
                    tipo_peca: nfe_entrada.tipo_peca.clone(),
                    quantidade_kg: nfe_entrada.quantidade_kg,
                    valor_total: nfe_entrada.valor_total,
                    data_entrada: nfe_entrada.data_emissao.clone(),
                };

                println!("🔍 DEBUG: Registrando entrada no estoque...");
                match registrar_entrada_nfe(pool, estoque_entrada).await {
                    Ok(_) => {
                        println!("✅ DEBUG: Entrada registrada no estoque!");
                        items_imported += 1;
                        total_value += parsed_item.valor_total;
                        total_weight += parsed_item.quantidade_kg;
                    }
                    Err(e) => {
                        println!("❌ DEBUG: Erro ao registrar no estoque: {}", e);
                        errors.push(format!("Erro ao registrar no estoque: {}", e));
                    }
                }
            }
            Err(e) => {
                println!("❌ DEBUG: Erro ao inserir NFe: {}", e);
                errors.push(format!("Erro ao inserir NFe: {}", e));
            }
        }
    }

    let success = items_imported > 0;
    let message = if success {
        if errors.is_empty() {
            format!("Importação concluída com sucesso! {} itens importados.", items_imported)
        } else {
            format!(
                "Importação parcialmente concluída. {} itens importados, {} erros: {}",
                items_imported,
                errors.len(),
                errors.join("; ")
            )
        }
    } else {
        format!("Falha na importação: {}", errors.join("; "))
    };

    Ok(ImportResult {
        success,
        message,
        items_imported,
        total_value,
        total_weight,
    })
}

#[tauri::command]
pub async fn validate_xml_file(file_path: String) -> Result<bool, String> {
    match parse_xml_file(&file_path) {
        Ok(items) => {
            if items.is_empty() {
                Err("Nenhum item de carne identificado no XML".to_string())
            } else {
                Ok(true)
            }
        }
        Err(e) => Err(format!("XML inválido: {}", e)),
    }
}

#[derive(serde::Serialize)]
pub struct XmlPreview {
    pub valid: bool,
    pub items: Vec<XmlPreviewItem>,
    pub total_items: usize,
    pub total_weight: f64,
    pub total_value: f64,
}

#[derive(serde::Serialize)]
pub struct XmlPreviewItem {
    pub produto: String,
    pub tipo_peca: String,
    pub quantidade_kg: f64,
    pub valor_unitario: f64,
    pub valor_total: f64,
    pub fornecedor: String,
}

#[tauri::command]
pub async fn preview_xml_file(file_path: String) -> Result<XmlPreview, String> {
    match parse_xml_file(&file_path) {
        Ok(parsed_items) => {
            let mut total_weight = 0.0;
            let mut total_value = 0.0;
            let mut preview_items = Vec::new();

            for item in &parsed_items {
                total_weight += item.quantidade_kg;
                total_value += item.valor_total;

                preview_items.push(XmlPreviewItem {
                    produto: item.produto.clone(),
                    tipo_peca: item.tipo_peca.clone(),
                    quantidade_kg: item.quantidade_kg,
                    valor_unitario: item.valor_unitario,
                    valor_total: item.valor_total,
                    fornecedor: item.fornecedor.clone(),
                });
            }

            Ok(XmlPreview {
                valid: !parsed_items.is_empty(),
                items: preview_items,
                total_items: parsed_items.len(),
                total_weight,
                total_value,
            })
        }
        Err(e) => Err(format!("Erro ao processar XML: {}", e)),
    }
}