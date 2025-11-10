use anyhow::{Result, anyhow};
use reqwest::Client;
use serde::{Deserialize, Serialize};
use sqlx::{SqlitePool, Row};
use chrono::{DateTime, Utc, Duration};
use std::env;
use crate::db::models::Licenca;

#[derive(Debug, Serialize, Deserialize)]
pub struct LicenseRequest {
    pub license_key: String,
    pub machine_id: String,
    pub software_version: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct LicenseResponse {
    pub valid: bool,
    pub expires_at: Option<String>,
    pub features: Vec<String>,
    pub max_users: Option<i32>,
    pub company_name: Option<String>,
    pub error_message: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct LicenseStatus {
    pub is_valid: bool,
    pub is_expired: bool,
    pub days_until_expiry: Option<i64>,
    pub features_enabled: Vec<String>,
    pub max_users: i32,
    pub company_name: String,
    pub last_validation: DateTime<Utc>,
}

pub struct LicensingService {
    client: Client,
    api_base_url: String,
    api_key: String,
}

impl LicensingService {
    pub fn new() -> Result<Self> {
        let api_base_url = env::var("LICENSE_API_URL")
            .unwrap_or_else(|_| "https://api.desossapro.com".to_string());
        
        let api_key = env::var("LICENSE_API_KEY")
            .map_err(|_| anyhow!("LICENSE_API_KEY não configurada no ambiente"))?;

        Ok(Self {
            client: Client::new(),
            api_base_url,
            api_key,
        })
    }

    pub async fn validate_license(
        &self,
        license_key: &str,
        machine_id: &str,
    ) -> Result<LicenseResponse> {
        let request = LicenseRequest {
            license_key: license_key.to_string(),
            machine_id: machine_id.to_string(),
            software_version: env!("CARGO_PKG_VERSION").to_string(),
        };

        let url = format!("{}/api/v1/licenses/validate", self.api_base_url);
        
        let response = self.client
            .post(&url)
            .header("Authorization", format!("Bearer {}", self.api_key))
            .header("Content-Type", "application/json")
            .json(&request)
            .send()
            .await?;

        if !response.status().is_success() {
            return Err(anyhow!(
                "Erro na validação da licença: HTTP {}",
                response.status()
            ));
        }

        let license_response: LicenseResponse = response.json().await?;
        
        if !license_response.valid {
            return Err(anyhow!(
                "Licença inválida: {}",
                license_response.error_message.unwrap_or_default()
            ));
        }

        Ok(license_response)
    }

    pub fn check_license_status<'a>(
        &'a self,
        pool: &'a SqlitePool,
    ) -> std::pin::Pin<Box<dyn std::future::Future<Output = Result<LicenseStatus>> + Send + 'a>> {
        Box::pin(async move {
        // Busca a licença atual no banco
        let licenca = self.get_current_license(pool).await?;
        
        let now = Utc::now();
        let last_validation = licenca.ultima_sincronizacao.unwrap_or_else(|| Utc::now() - Duration::days(1));

        // Verifica se precisa revalidar (a cada 24 horas)
        let should_revalidate = now.signed_duration_since(last_validation) > Duration::hours(24);

        // Carrega recursos habilitados do banco
        let features_enabled = self.get_features_from_db(pool, licenca.id).await
            .unwrap_or_else(|_| vec!["xml_import".to_string(), "desossa".to_string()]);

        let mut license_status = LicenseStatus {
            is_valid: licenca.status == "ativa",
            is_expired: false,
            days_until_expiry: None,
            features_enabled,
            max_users: 1, // Valor padrão
            company_name: licenca.empresa.clone().unwrap_or_default(),
            last_validation,
        };

        // Verifica expiração
        if let Some(validade) = &licenca.validade {
            let expiry_date = validade.and_hms_opt(23, 59, 59)
                .unwrap()
                .and_utc();
            
            if now > expiry_date {
                license_status.is_expired = true;
                license_status.is_valid = false;
            } else {
                let days_until_expiry = expiry_date.signed_duration_since(now).num_days();
                license_status.days_until_expiry = Some(days_until_expiry);
            }
        }

        // Revalida se necessário
        if should_revalidate && !license_status.is_expired {
            match self.revalidate_license(pool, &licenca).await {
                Ok(updated_status) => return Ok(updated_status),
                Err(e) => {
                    // Se falhar a revalidação, mantém o status atual mas marca como potencialmente inválido
                    eprintln!("Falha na revalidação da licença: {}", e);
                    if now.signed_duration_since(last_validation) > Duration::days(7) {
                        license_status.is_valid = false;
                    }
                }
            }
        }

        Ok(license_status)
        })
    }

    fn revalidate_license<'a>(
        &'a self,
        pool: &'a SqlitePool,
        licenca: &'a Licenca,
    ) -> std::pin::Pin<Box<dyn std::future::Future<Output = Result<LicenseStatus>> + Send + 'a>> {
        Box::pin(async move {
        let machine_id = self.get_machine_id()?;
        let response = self.validate_license(&licenca.chave, &machine_id).await?;

        // Atualiza a licença no banco
        self.update_license_from_response(pool, licenca.id, &response).await?;

        // Retorna o novo status
        self.check_license_status(pool).await
        })
    }

    pub async fn activate_license(
        &self,
        pool: &SqlitePool,
        license_key: &str,
    ) -> Result<LicenseStatus> {
        let machine_id = self.get_machine_id()?;
        let response = self.validate_license(license_key, &machine_id).await?;

        // Salva ou atualiza a licença no banco
        self.save_license_to_db(pool, license_key, &machine_id, &response).await?;

        self.check_license_status(pool).await
    }

    async fn save_license_to_db(
        &self,
        pool: &SqlitePool,
        license_key: &str,
        machine_id: &str,
        response: &LicenseResponse,
    ) -> Result<()> {
        let features_json = serde_json::to_string(&response.features)?;
        let now = Utc::now().to_rfc3339();

        let query = r#"
            INSERT OR REPLACE INTO licencas (
                chave_licenca, machine_id, empresa, data_expiracao,
                max_usuarios, recursos_habilitados, ativa, ultima_validacao
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        "#;

        sqlx::query(query)
            .bind(license_key)
            .bind(machine_id)
            .bind(response.company_name.as_deref().unwrap_or(""))
            .bind(&response.expires_at)
            .bind(response.max_users.unwrap_or(1))
            .bind(&features_json)
            .bind(true)
            .bind(&now)
            .execute(pool)
            .await?;

        Ok(())
    }

    async fn update_license_from_response(
        &self,
        pool: &SqlitePool,
        license_id: i64,
        response: &LicenseResponse,
    ) -> Result<()> {
        let features_json = serde_json::to_string(&response.features)?;
        let now = Utc::now().to_rfc3339();

        let query = r#"
            UPDATE licencas SET
                empresa = ?, data_expiracao = ?, max_usuarios = ?,
                recursos_habilitados = ?, ativa = ?, ultima_validacao = ?
            WHERE id = ?
        "#;

        sqlx::query(query)
            .bind(response.company_name.as_deref().unwrap_or(""))
            .bind(&response.expires_at)
            .bind(response.max_users.unwrap_or(1))
            .bind(&features_json)
            .bind(response.valid)
            .bind(&now)
            .bind(license_id)
            .execute(pool)
            .await?;

        Ok(())
    }

    async fn get_current_license(&self, pool: &SqlitePool) -> Result<Licenca> {
        let query = "SELECT * FROM licencas WHERE status = 'ativa' LIMIT 1";
        
        let row = sqlx::query(query)
            .fetch_optional(pool)
            .await?
            .ok_or_else(|| anyhow!("Nenhuma licença ativa encontrada"))?;

        // Parse manual da data para lidar com formato de string
        let ultima_sincronizacao = if let Some(date_str) = row.get::<Option<String>, _>("ultima_sincronizacao") {
            // Tenta fazer parse da data no formato "YYYY-MM-DD HH:MM:SS"
            match chrono::NaiveDateTime::parse_from_str(&date_str, "%Y-%m-%d %H:%M:%S") {
                Ok(naive_dt) => Some(naive_dt.and_utc()),
                Err(_) => {
                    // Se falhar, tenta outros formatos comuns
                    match chrono::DateTime::parse_from_rfc3339(&date_str) {
                        Ok(dt) => Some(dt.with_timezone(&Utc)),
                        Err(_) => None,
                    }
                }
            }
        } else {
            None
        };

        Ok(Licenca {
            id: row.get("id"),
            chave: row.get("chave"),
            empresa: row.get("empresa"),
            validade: row.get("validade"),
            status: row.get("status"),
            ultima_sincronizacao,
        })
    }

    fn get_machine_id(&self) -> Result<String> {
        // Gera um ID único da máquina baseado em características do hardware
        use std::process::Command;
        
        let output = if cfg!(target_os = "windows") {
            Command::new("wmic")
                .args(&["csproduct", "get", "UUID", "/value"])
                .output()
        } else if cfg!(target_os = "macos") {
            Command::new("system_profiler")
                .args(&["SPHardwareDataType"])
                .output()
        } else {
            Command::new("cat")
                .args(&["/etc/machine-id"])
                .output()
        };

        match output {
            Ok(output) => {
                let stdout = String::from_utf8_lossy(&output.stdout);
                let machine_id = stdout
                    .lines()
                    .find(|line| line.contains("UUID") || !line.trim().is_empty())
                    .unwrap_or("unknown")
                    .trim()
                    .to_string();
                
                if machine_id.is_empty() || machine_id == "unknown" {
                    Ok(format!("fallback-{}", uuid::Uuid::new_v4()))
                } else {
                    Ok(machine_id)
                }
            }
            Err(_) => Ok(format!("fallback-{}", uuid::Uuid::new_v4())),
        }
    }

    pub fn is_feature_enabled(&self, features: &[String], feature_name: &str) -> bool {
        features.iter().any(|f| f == feature_name)
    }

    async fn get_features_from_db(&self, pool: &SqlitePool, license_id: i64) -> Result<Vec<String>> {
        let query = "SELECT recursos_habilitados FROM licencas WHERE id = ?";
        
        let row = sqlx::query(query)
            .bind(license_id)
            .fetch_optional(pool)
            .await?;

        if let Some(row) = row {
            if let Some(features_json) = row.get::<Option<String>, _>("recursos_habilitados") {
                match serde_json::from_str::<Vec<String>>(&features_json) {
                    Ok(features) => return Ok(features),
                    Err(_) => {
                        // Se falhar o parse, retorna recursos básicos
                        return Ok(vec!["xml_import".to_string(), "desossa".to_string()]);
                    }
                }
            }
        }

        // Se não encontrar dados, retorna recursos básicos
        Ok(vec!["xml_import".to_string(), "desossa".to_string()])
    }
}

pub async fn check_feature_access(
    pool: &SqlitePool,
    feature_name: &str,
) -> Result<bool> {
    let licensing_service = LicensingService::new()?;
    let status = licensing_service.check_license_status(pool).await?;
    
    if !status.is_valid || status.is_expired {
        return Ok(false);
    }

    Ok(licensing_service.is_feature_enabled(&status.features_enabled, feature_name))
}

// Middleware para verificar licença antes de operações críticas
pub async fn require_valid_license(pool: &SqlitePool) -> Result<()> {
    let licensing_service = LicensingService::new()?;
    let status = licensing_service.check_license_status(pool).await?;
    
    if !status.is_valid {
        return Err(anyhow!("Licença inválida ou expirada"));
    }

    if status.is_expired {
        return Err(anyhow!("Licença expirada"));
    }

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_license_request_serialization() {
        let request = LicenseRequest {
            license_key: "test-key".to_string(),
            machine_id: "test-machine".to_string(),
            software_version: "1.0.0".to_string(),
        };

        let json = serde_json::to_string(&request).unwrap();
        assert!(json.contains("test-key"));
    }
}