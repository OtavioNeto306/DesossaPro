use serde::{Deserialize, Serialize};
use serde_xml_rs::from_str;
use anyhow::{Result, anyhow};
use std::fs;
use crate::db::models::CreateNfeEntrada;

#[derive(Debug, Deserialize)]
struct NfeProc {
    #[serde(rename = "NFe")]
    nfe: Nfe,
}

#[derive(Debug, Deserialize)]
struct Nfe {
    #[serde(rename = "infNFe")]
    inf_nfe: InfNfe,
}

#[derive(Debug, Deserialize)]
struct InfNfe {
    #[serde(rename = "@Id")]
    id: String,
    #[serde(rename = "ide")]
    ide: Ide,
    #[serde(rename = "emit")]
    emit: Emit,
    #[serde(rename = "det")]
    det: Vec<Det>,
}

#[derive(Debug, Deserialize)]
struct Ide {
    #[serde(rename = "dhEmi")]
    dh_emi: String,
}

#[derive(Debug, Deserialize)]
struct Emit {
    #[serde(rename = "CNPJ")]
    cnpj: String,
    #[serde(rename = "xNome")]
    x_nome: String,
}

#[derive(Debug, Deserialize)]
struct Det {
    #[serde(rename = "prod")]
    prod: Prod,
}

#[derive(Debug, Deserialize)]
struct Prod {
    #[serde(rename = "xProd")]
    x_prod: String,
    #[serde(rename = "qCom")]
    q_com: String,
    #[serde(rename = "vUnCom")]
    v_un_com: String,
    #[serde(rename = "vProd")]
    v_prod: String,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct ParsedNfe {
    pub chave_nfe: String,
    pub fornecedor: String,
    pub cnpj: String,
    pub produto: String,
    pub quantidade_kg: f64,
    pub valor_unitario: f64,
    pub valor_total: f64,
    pub tipo_peca: String,
    pub data_emissao: String,
}

pub fn parse_xml_file(file_path: &str) -> Result<Vec<ParsedNfe>> {
    let xml_content = fs::read_to_string(file_path)?;
    parse_xml_content(&xml_content)
}

pub fn parse_xml_content(xml_content: &str) -> Result<Vec<ParsedNfe>> {
    let nfe_proc: NfeProc = from_str(xml_content)
        .map_err(|e| anyhow!("Erro ao fazer parse do XML: {}", e))?;

    let mut parsed_items = Vec::new();
    
    // Extrai a chave da NFe (remove o prefixo "NFe")
    let chave_nfe = nfe_proc.nfe.inf_nfe.id.replace("NFe", "");
    
    // Extrai data de emissão (pega apenas a data, remove a hora)
    let data_emissao = nfe_proc.nfe.inf_nfe.ide.dh_emi
        .split('T')
        .next()
        .unwrap_or(&nfe_proc.nfe.inf_nfe.ide.dh_emi)
        .to_string();

    // Processa cada item da NFe
    for det in nfe_proc.nfe.inf_nfe.det {
        let produto = det.prod.x_prod.to_uppercase();
        
        // Identifica o tipo de peça baseado no nome do produto
        let tipo_peca = identify_piece_type(&produto);
        
        // Se não conseguir identificar o tipo de peça, pula este item
        if tipo_peca == "Outros" {
            continue;
        }

        let quantidade_kg = det.prod.q_com.replace(",", ".").parse::<f64>()
            .map_err(|_| anyhow!("Erro ao converter quantidade: {}", det.prod.q_com))?;
            
        let valor_unitario = det.prod.v_un_com.replace(",", ".").parse::<f64>()
            .map_err(|_| anyhow!("Erro ao converter valor unitário: {}", det.prod.v_un_com))?;
            
        let valor_total = det.prod.v_prod.replace(",", ".").parse::<f64>()
            .map_err(|_| anyhow!("Erro ao converter valor total: {}", det.prod.v_prod))?;

        parsed_items.push(ParsedNfe {
            chave_nfe: chave_nfe.clone(),
            fornecedor: nfe_proc.nfe.inf_nfe.emit.x_nome.clone(),
            cnpj: nfe_proc.nfe.inf_nfe.emit.cnpj.clone(),
            produto: produto.clone(),
            quantidade_kg,
            valor_unitario,
            valor_total,
            tipo_peca,
            data_emissao: data_emissao.clone(),
        });
    }

    if parsed_items.is_empty() {
        return Err(anyhow!("Nenhum item de carne identificado na NFe"));
    }

    Ok(parsed_items)
}

fn identify_piece_type(produto: &str) -> String {
    let produto_upper = produto.to_uppercase();
    
    // Identifica Dianteiro
    if produto_upper.contains("DIANTEIRO") || 
       produto_upper.contains("ACÉM") ||
       produto_upper.contains("COSTELA") ||
       produto_upper.contains("PALETA") ||
       produto_upper.contains("BRAÇO") ||
       produto_upper.contains("PESCOÇO") {
        return "Dianteiro".to_string();
    }
    
    // Identifica Traseiro
    if produto_upper.contains("TRASEIRO") ||
       produto_upper.contains("PICANHA") ||
       produto_upper.contains("ALCATRA") ||
       produto_upper.contains("COXÃO") ||
       produto_upper.contains("PATINHO") ||
       produto_upper.contains("LAGARTO") ||
       produto_upper.contains("MÚSCULO") {
        return "Traseiro".to_string();
    }
    
    // Identifica Carcaça
    if produto_upper.contains("CARCAÇA") ||
       produto_upper.contains("CARCACA") ||
       produto_upper.contains("CONTRAFILÉ") ||
       produto_upper.contains("CONTRAFILE") ||
       produto_upper.contains("FILÉ MIGNON") ||
       produto_upper.contains("FILE MIGNON") ||
       produto_upper.contains("FRALDINHA") {
        return "Carcaça".to_string();
    }
    
    // Se não identificar, retorna "Outros"
    "Outros".to_string()
}

pub fn convert_to_create_nfe(parsed: ParsedNfe, arquivo_xml: Option<String>) -> CreateNfeEntrada {
    CreateNfeEntrada {
        chave_nfe: parsed.chave_nfe,
        fornecedor: parsed.fornecedor,
        cnpj: parsed.cnpj,
        produto: parsed.produto,
        quantidade_kg: parsed.quantidade_kg,
        valor_unitario: parsed.valor_unitario,
        valor_total: parsed.valor_total,
        tipo_peca: Some(parsed.tipo_peca),
        data_emissao: parsed.data_emissao,
        arquivo_xml,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_identify_piece_type() {
        assert_eq!(identify_piece_type("DIANTEIRO DE BOI RESF"), "Dianteiro");
        assert_eq!(identify_piece_type("PICANHA BOVINA"), "Traseiro");
        assert_eq!(identify_piece_type("CARCAÇA BOVINA"), "Carcaça");
        assert_eq!(identify_piece_type("FRANGO INTEIRO"), "Outros");
    }
}