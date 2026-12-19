#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  // Wayland does not expose window or cursor positions, which the title bar's snap-to-top needs.
  // Prefer X11 (XWayland) on Linux unless the user chose a backend explicitly.
  #[cfg(target_os = "linux")]
  if std::env::var_os("GDK_BACKEND").is_none() && std::env::var_os("DISPLAY").is_some() {
    // SAFETY: called first thing in main, before any other thread is started.
    unsafe { std::env::set_var("GDK_BACKEND", "x11") };
  }
  tauri::Builder::default()
    .plugin(tauri_plugin_sql::Builder::default().build())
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
