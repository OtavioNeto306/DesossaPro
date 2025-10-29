use tauri::State;
use sqlx::SqlitePool;
use crate::services::{LicensingService, LicenseStatus};
use anyhow::Result;

#[derive(serde::Serialize)]
pub struct LicenseInfo {
    pub is_valid: bool,
    pub is_expired: bool,
    pub days_until_expiry: Option<i64>,
    pub features_enabled: Vec<String>,
    pub max_users: i32,
    pub company_name: String,
    pub last_validation: String,
}

#[derive(serde::Serialize)]
pub struct ActivationResult {
    pub success: bool,
    pub message: String,
    pub license_info: Option<LicenseInfo>,
}

#[tauri::command]
pub async fn get_license_status(
    pool: State<'_, SqlitePool>,
) -> Result<LicenseInfo, String> {
    let licensing_service = match LicensingService::new() {
        Ok(service) => service,
        Err(e) => return Err(format!("Erro ao inicializar serviço de licenciamento: {}", e)),
    };

    match licensing_service.check_license_status(&pool).await {
        Ok(status) => Ok(convert_license_status(status)),
        Err(e) => Err(format!("Erro ao verificar status da licença: {}", e)),
    }
}

#[tauri::command]
pub async fn activate_license(
    license_key: String,
    pool: State<'_, SqlitePool>,
) -> Result<ActivationResult, String> {
    let licensing_service = match LicensingService::new() {
        Ok(service) => service,
        Err(e) => {
            return Ok(ActivationResult {
                success: false,
                message: format!("Erro ao inicializar serviço de licenciamento: {}", e),
                license_info: None,
            });
        }
    };

    match licensing_service.activate_license(&pool, &license_key).await {
        Ok(status) => Ok(ActivationResult {
            success: true,
            message: "Licença ativada com sucesso!".to_string(),
            license_info: Some(convert_license_status(status)),
        }),
        Err(e) => Ok(ActivationResult {
            success: false,
            message: format!("Erro ao ativar licença: {}", e),
            license_info: None,
        }),
    }
}

#[tauri::command]
pub async fn validate_license_key(
    license_key: String,
) -> Result<bool, String> {
    if license_key.trim().is_empty() {
        return Err("Chave de licença não pode estar vazia".to_string());
    }

    // Validação básica do formato da chave
    if license_key.len() < 10 {
        return Err("Chave de licença muito curta".to_string());
    }

    // Aqui você pode adicionar validações adicionais de formato
    // Por exemplo, verificar se contém apenas caracteres alfanuméricos e hífens
    let valid_chars = license_key
        .chars()
        .all(|c| c.is_alphanumeric() || c == '-' || c == '_');

    if !valid_chars {
        return Err("Chave de licença contém caracteres inválidos".to_string());
    }

    Ok(true)
}

#[tauri::command]
pub async fn check_feature_enabled(
    feature_name: String,
    pool: State<'_, SqlitePool>,
) -> Result<bool, String> {
    match crate::services::check_feature_access(&pool, &feature_name).await {
        Ok(enabled) => Ok(enabled),
        Err(e) => Err(format!("Erro ao verificar recurso: {}", e)),
    }
}

#[derive(serde::Serialize)]
pub struct FeatureInfo {
    pub name: String,
    pub enabled: bool,
    pub description: String,
}

#[tauri::command]
pub async fn get_available_features(
    pool: State<'_, SqlitePool>,
) -> Result<Vec<FeatureInfo>, String> {
    let licensing_service = match LicensingService::new() {
        Ok(service) => service,
        Err(e) => return Err(format!("Erro ao inicializar serviço de licenciamento: {}", e)),
    };

    let status = match licensing_service.check_license_status(&pool).await {
        Ok(status) => status,
        Err(_) => {
            // Se não conseguir verificar o status, retorna recursos básicos
            return Ok(get_basic_features());
        }
    };

    let all_features = vec![
        ("xml_import", "Importação de XML (NF-e)"),
        ("desossa", "Módulo de Desossa"),
        ("estoque_avancado", "Gestão Avançada de Estoque"),
        ("relatorios", "Relatórios e Analytics"),
        ("backup_automatico", "Backup Automático"),
        ("multi_usuario", "Suporte Multi-usuário"),
        ("api_integracao", "API para Integração"),
        ("suporte_premium", "Suporte Premium"),
    ];

    let mut features = Vec::new();
    for (feature_name, description) in all_features {
        let enabled = if status.is_valid && !status.is_expired {
            licensing_service.is_feature_enabled(&status.features_enabled, feature_name)
        } else {
            // Recursos básicos sempre disponíveis
            matches!(feature_name, "xml_import" | "desossa")
        };

        features.push(FeatureInfo {
            name: feature_name.to_string(),
            enabled,
            description: description.to_string(),
        });
    }

    Ok(features)
}

fn get_basic_features() -> Vec<FeatureInfo> {
    vec![
        FeatureInfo {
            name: "xml_import".to_string(),
            enabled: true,
            description: "Importação de XML (NF-e)".to_string(),
        },
        FeatureInfo {
            name: "desossa".to_string(),
            enabled: true,
            description: "Módulo de Desossa".to_string(),
        },
        FeatureInfo {
            name: "estoque_avancado".to_string(),
            enabled: false,
            description: "Gestão Avançada de Estoque".to_string(),
        },
        FeatureInfo {
            name: "relatorios".to_string(),
            enabled: false,
            description: "Relatórios e Analytics".to_string(),
        },
    ]
}

fn convert_license_status(status: LicenseStatus) -> LicenseInfo {
    LicenseInfo {
        is_valid: status.is_valid,
        is_expired: status.is_expired,
        days_until_expiry: status.days_until_expiry,
        features_enabled: status.features_enabled,
        max_users: status.max_users,
        company_name: status.company_name,
        last_validation: status.last_validation.to_rfc3339(),
    }
}

#[tauri::command]
pub async fn deactivate_license(
    pool: State<'_, SqlitePool>,
) -> Result<String, String> {
    let query = "UPDATE licencas SET ativa = false WHERE ativa = true";
    
    match sqlx::query(query).execute(pool.inner()).await {
        Ok(_) => Ok("Licença desativada com sucesso".to_string()),
        Err(e) => Err(format!("Erro ao desativar licença: {}", e)),
    }
}

#[derive(serde::Serialize)]
pub struct LicenseUsage {
    pub current_users: i32,
    pub max_users: i32,
    pub usage_percentage: f64,
}

#[tauri::command]
pub async fn get_license_usage(
    pool: State<'_, SqlitePool>,
) -> Result<LicenseUsage, String> {
    let licensing_service = match LicensingService::new() {
        Ok(service) => service,
        Err(e) => return Err(format!("Erro ao inicializar serviço de licenciamento: {}", e)),
    };

    let status = match licensing_service.check_license_status(&pool).await {
        Ok(status) => status,
        Err(e) => return Err(format!("Erro ao verificar status da licença: {}", e)),
    };

    // Por enquanto, simula 1 usuário atual (pode ser expandido para multi-usuário)
    let current_users = 1;
    let max_users = status.max_users;
    let usage_percentage = (current_users as f64 / max_users as f64) * 100.0;

    Ok(LicenseUsage {
        current_users,
        max_users,
        usage_percentage,
    })
}