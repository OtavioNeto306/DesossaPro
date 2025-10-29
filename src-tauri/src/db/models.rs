use serde::{Deserialize, Serialize};
use chrono::{DateTime, Utc, NaiveDate};
use sqlx::FromRow;

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct Licenca {
    pub id: i64,
    pub chave: String,
    pub empresa: Option<String>,
    pub validade: Option<NaiveDate>,
    pub status: String,
    pub ultima_sincronizacao: Option<DateTime<Utc>>,
}

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct NfeEntrada {
    pub id: i64,
    pub chave_nfe: String,
    pub fornecedor: String,
    pub cnpj: String,
    pub produto: String,
    pub quantidade_kg: f64,
    pub valor_unitario: f64,
    pub valor_total: f64,
    pub tipo_peca: Option<String>,
    pub data_emissao: String,
    pub arquivo_xml: Option<String>,
    pub status: String,
}

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct ReceitaDesossa {
    pub id: i64,
    pub tipo_peca: String,
    pub corte: String,
    pub percentual: f64,
}

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct EstoqueEntrada {
    pub id: i64,
    pub id_nfe: Option<i64>,
    pub tipo_peca: Option<String>,
    pub quantidade_kg: f64,
    pub valor_total: f64,
    pub data_entrada: String,
}

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct EstoqueCortes {
    pub id: i64,
    pub id_entrada: Option<i64>,
    pub corte: String,
    pub quantidade_kg: f64,
    pub preco_venda: Option<f64>,
    pub custo_unitario: f64,
    pub margem: Option<f64>,
    pub data_geracao: String,
}

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct Movimentacao {
    pub id: i64,
    pub tipo: String,
    pub descricao: Option<String>,
    pub data_movimento: String,
    pub id_origem: Option<i64>,
    pub referencia: Option<String>,
    pub valor: f64,
}

// DTOs para criação de registros
#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct CreateNfeEntrada {
    pub chave_nfe: String,
    pub fornecedor: String,
    pub cnpj: String,
    pub produto: String,
    pub quantidade_kg: f64,
    pub valor_unitario: f64,
    pub valor_total: f64,
    pub tipo_peca: Option<String>,
    pub data_emissao: String,
    pub arquivo_xml: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct CreateEstoqueEntrada {
    pub id_nfe: Option<i64>,
    pub tipo_peca: Option<String>,
    pub quantidade_kg: f64,
    pub valor_total: f64,
    pub data_entrada: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct CreateEstoqueCortes {
    pub id_entrada: Option<i64>,
    pub corte: String,
    pub quantidade_kg: f64,
    pub preco_venda: Option<f64>,
    pub custo_unitario: f64,
    pub margem: Option<f64>,
    pub data_geracao: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct CreateMovimentacao {
    pub tipo: String,
    pub descricao: Option<String>,
    pub data_movimento: String,
    pub id_origem: Option<i64>,
    pub referencia: Option<String>,
    pub valor: f64,
}