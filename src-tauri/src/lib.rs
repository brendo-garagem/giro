/// Só o nome do arquivo, sem pastas: o caminho nunca vem da tela.
fn file_name(name: &str) -> Result<String, String> {
  std::path::Path::new(name)
    .file_name()
    .and_then(|n| n.to_str())
    .map(str::to_owned)
    .ok_or_else(|| "nome de arquivo inválido".into())
}

/// Computador: pergunta onde salvar e grava o PDF. Devolve false se a pessoa cancelar.
#[cfg(desktop)]
#[tauri::command]
async fn save_receipt(name: String, bytes: Vec<u8>) -> Result<bool, String> {
  let picked = rfd::AsyncFileDialog::new()
    .set_title("Salvar recibo")
    .set_file_name(file_name(&name)?)
    .add_filter("PDF", &["pdf"])
    .save_file()
    .await;
  match picked {
    Some(file) => file.write(&bytes).await.map(|_| true).map_err(|e| e.to_string()),
    None => Ok(false),
  }
}

/// Celular: deixa a imagem numa pasta própria do cache para a folha de compartilhar.
/// Precisa ser uma subpasta: o plugin copia o arquivo para a raiz do cache com o mesmo nome.
#[cfg(mobile)]
#[tauri::command]
fn prepare_receipt(app: tauri::AppHandle, name: String, bytes: Vec<u8>) -> Result<String, String> {
  use tauri::Manager;
  let dir = app.path().app_cache_dir().map_err(|e| e.to_string())?.join("recibos");
  std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
  let path = dir.join(file_name(&name)?);
  std::fs::write(&path, bytes).map_err(|e| e.to_string())?;
  Ok(path.to_string_lossy().into_owned())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  let mut builder = tauri::Builder::default();

  // GPS e folha de compartilhar: só no celular.
  #[cfg(mobile)]
  {
    builder = builder
      .plugin(tauri_plugin_geolocation::init())
      .plugin(tauri_plugin_sharekit::init())
      .invoke_handler(tauri::generate_handler![prepare_receipt]);
  }

  // No computador, um link giro:// aberto pelo navegador volta para a janela que já está aberta.
  // A atualização automática também só existe no computador.
  #[cfg(desktop)]
  {
    use tauri::Manager;
    builder = builder
      .invoke_handler(tauri::generate_handler![save_receipt])
      .plugin(tauri_plugin_process::init())
      .plugin(tauri_plugin_updater::Builder::new().build());
    builder = builder.plugin(tauri_plugin_single_instance::init(|app, _argv, _cwd| {
      if let Some(window) = app.get_webview_window("main") {
        let _ = window.unminimize();
        let _ = window.set_focus();
      }
    }));
  }

  builder
    .plugin(tauri_plugin_deep_link::init())
    .plugin(tauri_plugin_opener::init())
    .setup(|app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }
      Ok(())
    })
    .run(tauri::generate_context!())
    .expect("error while building tauri application");
}
