#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  let mut builder = tauri::Builder::default();

  // GPS: só no celular.
  #[cfg(mobile)]
  {
    builder = builder.plugin(tauri_plugin_geolocation::init());
  }

  // No computador, um link giro:// aberto pelo navegador volta para a janela que já está aberta.
  // A atualização automática também só existe no computador.
  #[cfg(desktop)]
  {
    use tauri::Manager;
    builder = builder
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
