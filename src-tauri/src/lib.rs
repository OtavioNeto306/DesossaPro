mod db;
mod services;
mod api;


use std::env;
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    // Carrega variáveis de ambiente do arquivo .env
    if let Err(e) = dotenv::dotenv() {
        println!("Aviso: Não foi possível carregar arquivo .env: {}", e);
    } else {
        println!("Arquivo .env carregado com sucesso!");
    }
    
    // Configura variáveis de ambiente se não estiverem definidas
    if env::var("DATABASE_URL").is_err() {
        env::set_var("DATABASE_URL", "sqlite:desossapro.db");
    }

    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            // Verifica se a janela principal foi criada e força visibilidade
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.show();
                let _ = window.set_focus();
            }
            
            // Inicializa o banco de dados
            tauri::async_runtime::block_on(async {
                match db::init_database().await {
                    Ok(pool) => {
                        app.manage(pool);
                        println!("Banco de dados inicializado com sucesso!");
                    }
                    Err(e) => {
                        eprintln!("Erro ao inicializar banco de dados: {}", e);
                        std::process::exit(1);
                    }
                }
            });
            
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            // XML API
            api::import_xml_file,
            api::validate_xml_file,
            api::preview_xml_file,
            
            // Estoque API
            api::get_resumo_estoque,
            api::get_estoque_entrada,
            api::get_estoque_cortes,
            api::get_movimentacoes,
            api::registrar_venda,
            api::ajustar_estoque,
            api::registrar_perda_estoque,
            api::get_alertas_estoque_baixo,
            api::debug_database_counts,
            
            // Desossa API
            api::executar_desossa,
            api::get_rendimento_periodo,
            api::get_margem_cortes,
            api::get_tipos_peca_disponiveis,
            api::simular_desossa,
            
            // License API
            api::get_license_status,
            api::activate_license,
            api::validate_license_key,
            api::check_feature_enabled,
            api::get_available_features,
            api::deactivate_license,
            api::get_license_usage,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
