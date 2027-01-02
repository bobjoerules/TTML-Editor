mod downloader;

use std::fs;
use std::sync::Mutex;
use std::time::{Duration, Instant};

use discord_rich_presence::{DiscordIpc, DiscordIpcClient, activity};

const DISCORD_CLIENT_ID: &str = "1564500602854318111";
const DISCORD_LOGO_URL: &str =
    "https://raw.githubusercontent.com/bobjoerules/TTML-Editor/main/public/logo.png";
const REPOSITORY_URL: &str = "https://github.com/bobjoerules/TTML-Editor";

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
#[allow(dead_code)]
struct DiscordActivityPayload {
    details: Option<String>,
    state: Option<String>,
    playing: bool,
    activity_type: Option<String>,
    status_display_type: Option<String>,
    show_repository_button: bool,
    start_timestamp: Option<i64>,
    end_timestamp: Option<i64>,
    large_image: Option<String>,
    large_image_text: Option<String>,
    small_image: Option<String>,
    small_image_text: Option<String>,
}

struct DiscordConnection {
    client: Option<DiscordIpcClient>,
    retry_after: Option<Instant>,
}

impl Default for DiscordConnection {
    fn default() -> Self {
        Self {
            client: None,
            retry_after: None,
        }
    }
}

#[derive(Default)]
struct DiscordState(Mutex<DiscordConnection>);

fn connect_discord() -> Result<DiscordIpcClient, String> {
    let mut client = DiscordIpcClient::new(DISCORD_CLIENT_ID);
    client.connect().map_err(|e| e.to_string())?;
    Ok(client)
}

#[tauri::command]
async fn set_discord_activity(
    payload: DiscordActivityPayload,
    discord: tauri::State<'_, DiscordState>,
) -> Result<(), String> {
    let mut connection = discord.0.lock().map_err(|e| e.to_string())?;
    if connection.client.is_none() {
        if connection
            .retry_after
            .is_some_and(|retry_after| retry_after > Instant::now())
        {
            return Ok(());
        }
        match connect_discord() {
            Ok(client) => {
                connection.client = Some(client);
                connection.retry_after = None;
            }
            Err(error) => {
                log::debug!("Discord RPC is unavailable: {error}");
                connection.retry_after = Some(Instant::now() + Duration::from_secs(5));
                return Ok(());
            }
        }
    }

    let mut assets = activity::Assets::new();

    if let Some(large_image) = payload.large_image.as_deref() {
        if large_image.starts_with("http://") || large_image.starts_with("https://") {
            assets = assets.large_image(large_image);
        } else {
            assets = assets.large_image(DISCORD_LOGO_URL);
        }
    } else {
        assets = assets.large_image(DISCORD_LOGO_URL);
    }

    if let Some(large_image_text) = payload.large_image_text.as_deref() {
        assets = assets.large_text(large_image_text);
    } else {
        assets = assets.large_text("TTML Editor");
    }

    if let Some(small_image) = payload.small_image.as_deref() {
        if small_image.starts_with("http://") || small_image.starts_with("https://") {
            assets = assets.small_image(small_image);
        }
    }
    if let Some(small_image_text) = payload.small_image_text.as_deref() {
        assets = assets.small_text(small_image_text);
    }

    let activity_type = match payload.activity_type.as_deref() {
        Some("playing") => activity::ActivityType::Playing,
        Some("watching") => activity::ActivityType::Watching,
        Some("competing") => activity::ActivityType::Competing,
        _ => activity::ActivityType::Listening,
    };

    let status_display_type = match payload.status_display_type.as_deref() {
        Some("details") => activity::StatusDisplayType::Details,
        Some("state") => activity::StatusDisplayType::State,
        _ => activity::StatusDisplayType::Name,
    };

    let mut rich_presence = activity::Activity::new()
        .activity_type(activity_type)
        .status_display_type(status_display_type)
        .assets(assets);

    if let Some(details) = payload.details.as_deref() {
        rich_presence = rich_presence.details(details);
    }
    if let Some(state) = payload.state.as_deref() {
        rich_presence = rich_presence.state(state);
    }

    if payload.show_repository_button {
        rich_presence = rich_presence.buttons(vec![activity::Button::new(
            "View repository",
            REPOSITORY_URL,
        )]);
    }

    if let Some(start) = payload.start_timestamp {
        let mut timestamps = activity::Timestamps::new().start(start);
        if let Some(end) = payload.end_timestamp {
            timestamps = timestamps.end(end);
        }
        rich_presence = rich_presence.timestamps(timestamps);
    }

    let result = connection
        .client
        .as_mut()
        .expect("Discord client was initialized")
        .set_activity(rich_presence)
        .map_err(|e| e.to_string());
    if result.is_err() {
        connection.client = None;
        connection.retry_after = Some(Instant::now() + Duration::from_secs(5));
    }
    result
}

#[tauri::command]
async fn clear_discord_activity(discord: tauri::State<'_, DiscordState>) -> Result<(), String> {
    let mut connection = discord.0.lock().map_err(|e| e.to_string())?;
    if let Some(client) = connection.client.as_mut() {
        let result = client.clear_activity().map_err(|e| e.to_string());
        if result.is_err() {
            connection.client = None;
        }
        return result;
    }
    connection.retry_after = None;
    Ok(())
}

#[derive(serde::Serialize)]
struct OpenFileData {
    pub filename: String,
    pub data: String,
    pub ext: String,
}

#[tauri::command]
fn convert_audio_mp3_to_flac(input_data: Vec<u8>, filename: String) -> Result<Vec<u8>, String> {
    let temp_dir = std::env::temp_dir();
    let input_path = temp_dir.join(format!("ttml_tool_input_{}", filename));
    let output_path = temp_dir.join("ttml_tool_output.flac");

    if let Err(e) = fs::write(&input_path, &input_data) {
        return Err(format!("Failed to write temp input file: {}", e));
    }

    let ffmpeg_result = std::process::Command::new("ffmpeg")
        .args([
            "-y",
            "-i",
            input_path.to_str().unwrap(),
            "-codec:a",
            "flac",
            "-sample-rate",
            "44100",
            output_path.to_str().unwrap(),
        ])
        .output();

    let _ = fs::remove_file(&input_path);

    match ffmpeg_result {
        Ok(result) => {
            if result.status.success() {
                match fs::read(&output_path) {
                    Ok(converted_data) => {
                        let _ = fs::remove_file(&output_path);
                        Ok(converted_data)
                    }
                    Err(e) => Err(format!("Failed to read converted file: {}", e)),
                }
            } else {
                let stderr_output = String::from_utf8_lossy(&result.stderr);
                let stdout_output = String::from_utf8_lossy(&result.stdout);
                if stderr_output.contains("not found")
                    || stderr_output.is_empty() && stdout_output.is_empty()
                {
                    Err(
                        "ffmpeg not found. Please install ffmpeg and ensure it's in your PATH."
                            .to_string(),
                    )
                } else {
                    Err(format!(
                        "FFmpeg conversion failed: {}\nStdout: {}",
                        stderr_output, stdout_output
                    ))
                }
            }
        }
        Err(e) => {
            let error_msg = if e.kind() == std::io::ErrorKind::NotFound {
                "ffmpeg not found. Please install ffmpeg and ensure it's in your PATH.".to_string()
            } else {
                format!(
                    "Failed to run ffmpeg: {}. Make sure ffmpeg is installed and in your PATH.",
                    e
                )
            };
            Err(error_msg)
        }
    }
}

#[tauri::command]
fn get_open_file_data() -> Option<OpenFileData> {
    let filename = std::env::args().nth(1);
    if let Some(filename) = filename {
        let path = std::path::Path::new(&filename);
        let ext = path
            .extension()
            .map(|x| x.to_string_lossy().into_owned())
            .unwrap_or_default();
        if let Ok(data) = std::fs::read_to_string(&filename) {
            return Some(OpenFileData {
                filename,
                data,
                ext,
            });
        }
    }

    None
}

#[tauri::command]
fn restart_app(app: tauri::AppHandle) {
    app.restart();
}

fn clamp_window_to_monitor(window: &tauri::WebviewWindow) {
    let monitor = window
        .current_monitor()
        .ok()
        .flatten()
        .or_else(|| window.primary_monitor().ok().flatten());
    let Some(monitor) = monitor else {
        return;
    };

    let work_area = monitor.work_area();
    let max_w = work_area.size.width.max(640);
    let max_h = work_area.size.height.max(480);

    if let (Ok(outer_size), Ok(inner_size)) = (window.outer_size(), window.inner_size()) {
        let chrome_w = outer_size.width.saturating_sub(inner_size.width);
        let chrome_h = outer_size.height.saturating_sub(inner_size.height);
        let max_inner_w = max_w.saturating_sub(chrome_w).max(640);
        let max_inner_h = max_h.saturating_sub(chrome_h).max(480);

        let needs_resize = outer_size.width > max_w || outer_size.height > max_h;
        let clamped_inner_w = inner_size.width.min(max_inner_w);
        let clamped_inner_h = inner_size.height.min(max_inner_h);

        if needs_resize {
            if window.is_maximized().unwrap_or(false) {
                let _ = window.unmaximize();
            }
            let _ = window.set_size(tauri::PhysicalSize::new(clamped_inner_w, clamped_inner_h));
        }

        let effective_outer_w = if needs_resize {
            (clamped_inner_w + chrome_w).min(max_w)
        } else {
            outer_size.width
        };
        let effective_outer_h = if needs_resize {
            (clamped_inner_h + chrome_h).min(max_h)
        } else {
            outer_size.height
        };

        if let Ok(outer_pos) = window.outer_position() {
            let min_x = work_area.position.x;
            let min_y = work_area.position.y;
            let max_x = min_x + (max_w as i32 - effective_outer_w as i32).max(0);
            let max_y = min_y + (max_h as i32 - effective_outer_h as i32).max(0);
            let clamped_x = outer_pos.x.clamp(min_x, max_x);
            let clamped_y = outer_pos.y.clamp(min_y, max_y);
            if clamped_x != outer_pos.x || clamped_y != outer_pos.y {
                let _ = window.set_position(tauri::PhysicalPosition::new(clamped_x, clamped_y));
            }
        }
    }
}

#[tauri::command]
fn clamp_window_to_monitor_cmd(window: tauri::WebviewWindow) {
    clamp_window_to_monitor(&window);
}

#[tauri::command]
async fn create_new_window(app: tauri::AppHandle) -> Result<(), String> {
    use std::time::{SystemTime, UNIX_EPOCH};
    use tauri::Manager;
    let timestamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis();
    let window_id = format!("window-{}", timestamp);

    // If an existing window is open, offset the new window slightly so it doesn't overlap completely
    let (pos_x, pos_y) = if let Some(main_win) = app.get_webview_window("main") {
        let is_max = main_win.is_maximized().unwrap_or(false);
        if !is_max {
            if let (Ok(pos), Ok(scale)) = (main_win.outer_position(), main_win.scale_factor()) {
                let logical = pos.to_logical::<f64>(scale);
                (Some(logical.x + 32.0), Some(logical.y + 32.0))
            } else {
                (None, None)
            }
        } else {
            (None, None)
        }
    } else {
        (None, None)
    };

    #[allow(unused_mut)]
    let mut builder = tauri::WebviewWindowBuilder::new(
        &app,
        &window_id,
        tauri::WebviewUrl::App("index.html".into()),
    )
    .inner_size(800.0, 600.0)
    .min_inner_size(640.0, 480.0)
    .resizable(true)
    .devtools(true)
    .disable_drag_drop_handler()
    .theme(Some(tauri::Theme::Dark))
    .browser_extensions_enabled(true);

    if let (Some(x), Some(y)) = (pos_x, pos_y) {
        builder = builder.position(x, y);
    } else {
        builder = builder.center();
    }

    #[cfg(target_os = "macos")]
    {
        builder = builder
            .title("")
            .hidden_title(true)
            .title_bar_style(tauri::TitleBarStyle::Overlay)
            .visible(false);
    }

    #[cfg(target_os = "windows")]
    {
        builder = builder
            .title("TTML Editor")
            .decorations(false)
            .transparent(true)
            .visible(true)
            .effects(
                tauri::window::EffectsBuilder::new()
                    .effects([tauri::window::Effect::Tabbed, tauri::window::Effect::Mica])
                    .build(),
            );
    }

    #[cfg(target_os = "linux")]
    {
        builder = builder.title("").decorations(false).visible(true);
    }

    let webview_window = builder.build().map_err(|e| e.to_string())?;
    clamp_window_to_monitor(&webview_window);

    #[cfg(target_os = "macos")]
    {
        use tauri_plugin_decorum::WebviewWindowExt;
        let _ = webview_window.set_traffic_lights_inset(16.0, 20.0);
        let _ = webview_window.make_transparent();
        let win_clone = webview_window.clone();
        webview_window.on_window_event(move |evt| {
            if let tauri::WindowEvent::Resized(_) = evt {
                let _ = win_clone.set_traffic_lights_inset(16.0, 20.0);
            }
        });
    }

    let _ = webview_window.show();
    let _ = webview_window.set_focus();

    let fallback_window = webview_window.clone();
    std::thread::spawn(move || {
        std::thread::sleep(std::time::Duration::from_millis(500));
        let _ = fallback_window.show();
        let _ = fallback_window.set_focus();
    });

    Ok(())
}

#[tauri::command]
async fn fetch_url(
    url: String,
    headers: Option<std::collections::HashMap<String, String>>,
) -> Result<String, String> {
    let client = reqwest::Client::builder()
        .user_agent("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36")
        .timeout(std::time::Duration::from_secs(20))
        .build()
        .map_err(|e| e.to_string())?;

    let mut req = client.get(&url);
    if let Some(headers_map) = headers {
        for (k, v) in headers_map {
            req = req.header(k, v);
        }
    }

    let resp = req
        .send()
        .await
        .map_err(|e| format!("Network request failed: {e}"))?;

    let status = resp.status();
    if !status.is_success() {
        return Err(format!("Server returned HTTP {}", status.as_u16()));
    }

    let body = resp.text().await.map_err(|e| e.to_string())?;
    Ok(body)
}

#[tauri::command]
async fn save_audio_to_folder(
    folder: String,
    file_name: String,
    data: Vec<u8>,
) -> Result<String, String> {
    let target_dir = std::path::PathBuf::from(folder.trim());
    if target_dir.as_os_str().is_empty() {
        return Err("No download folder selected.".to_string());
    }
    if !target_dir.exists() {
        std::fs::create_dir_all(&target_dir)
            .map_err(|e| format!("Failed to create folder: {e}"))?;
    }
    let clean_name = file_name
        .chars()
        .map(|c| match c {
            '/' | '\\' | '?' | '%' | '*' | ':' | '|' | '"' | '<' | '>' => '-',
            _ => c,
        })
        .collect::<String>()
        .trim()
        .to_string();
    let final_name = if clean_name.is_empty() {
        "audio.mp3".to_string()
    } else {
        clean_name
    };
    let full_path = target_dir.join(final_name);
    std::fs::write(&full_path, data).map_err(|e| format!("Failed to write file: {e}"))?;
    Ok(full_path.to_string_lossy().into_owned())
}

#[tauri::command]
async fn fetch_binary(url: String) -> Result<tauri::ipc::Response, String> {
    let client = reqwest::Client::builder()
        .user_agent("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36")
        .timeout(std::time::Duration::from_secs(120))
        .build()
        .map_err(|e| e.to_string())?;

    let resp = client
        .get(&url)
        .send()
        .await
        .map_err(|e| format!("Network request failed: {e}"))?;

    let status = resp.status();
    if !status.is_success() {
        return Err(format!("Server returned HTTP {}", status.as_u16()));
    }

    let bytes = resp.bytes().await.map_err(|e| e.to_string())?;
    Ok(tauri::ipc::Response::new(bytes.to_vec()))
}

#[tauri::command]
async fn fetch_apple_ttml(url: String) -> Result<String, String> {
    let client = reqwest::Client::builder()
        .user_agent("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36")
        .timeout(std::time::Duration::from_secs(20))
        .build()
        .map_err(|e| e.to_string())?;

    let resp = client
        .get(&url)
        .send()
        .await
        .map_err(|e| format!("Network request failed: {e}"))?;

    let status = resp.status();
    if !status.is_success() {
        if status.as_u16() == 404 {
            return Err("Track or lyrics not found for this Spotify ID.".to_string());
        }
        return Err(format!("Server returned HTTP {}", status.as_u16()));
    }

    let body = resp.text().await.map_err(|e| e.to_string())?;
    Ok(body)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
#[allow(clippy::missing_panics_doc)]
pub fn run() {
    let mut builder = tauri::Builder::default()
        .plugin(tauri_plugin_os::init())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_decorum::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_process::init());

    #[cfg(any(target_os = "macos", windows, target_os = "linux"))]
    {
        builder = builder.plugin(tauri_plugin_updater::Builder::new().build());
    }

    #[cfg(desktop)]
    {
        use tauri_plugin_window_state::StateFlags;

        builder = builder.plugin(
            tauri_plugin_window_state::Builder::default()
                .with_filter(|label| label == "main")
                .with_state_flags(StateFlags::SIZE | StateFlags::MAXIMIZED | StateFlags::FULLSCREEN)
                .build(),
        );
    }

    builder
        .manage(DiscordState::default())
        .manage(downloader::DownloaderState::default())
        .setup(|app| {
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            }
            #[cfg(target_os = "macos")]
            {
                use tauri::menu::{Menu, MenuItem, PredefinedMenuItem, Submenu};
                use tauri::{Emitter, Manager};
                use tauri_plugin_decorum::WebviewWindowExt;

                let handle = app.handle();

                // 1. App menu
                let app_menu = Submenu::new(app, "TTML Editor", true)?;
                app_menu.append(&PredefinedMenuItem::about(app, None, None)?)?;
                app_menu.append(&PredefinedMenuItem::separator(app)?)?;
                let account_item = MenuItem::with_id(
                    app,
                    "menu-cloud-auth",
                    "Cloud Account...",
                    true,
                    None::<&str>,
                )?;
                app_menu.append(&account_item)?;
                let settings_item = MenuItem::with_id(
                    app,
                    "menu-settings",
                    "Settings...",
                    true,
                    Some("CmdOrCtrl+,"),
                )?;
                app_menu.append(&settings_item)?;
                app_menu.append(&PredefinedMenuItem::separator(app)?)?;
                app_menu.append(&PredefinedMenuItem::quit(app, None)?)?;

                // 2. File menu
                let file_menu = Submenu::new(app, "File", true)?;
                let new_file_item =
                    MenuItem::with_id(app, "menu-new-file", "New File", true, Some("CmdOrCtrl+N"))?;
                let new_window_item = MenuItem::with_id(
                    app,
                    "menu-new-window",
                    "New Window",
                    true,
                    Some("CmdOrCtrl+Shift+N"),
                )?;
                let open_file_item = MenuItem::with_id(
                    app,
                    "menu-open-file",
                    "Open File...",
                    true,
                    Some("CmdOrCtrl+O"),
                )?;
                let open_cloud_item = MenuItem::with_id(
                    app,
                    "menu-cloud-open",
                    "Open from Cloud...",
                    true,
                    Some("CmdOrCtrl+Shift+O"),
                )?;
                let save_file_item = MenuItem::with_id(
                    app,
                    "menu-save-file",
                    "Save File",
                    true,
                    Some("CmdOrCtrl+S"),
                )?;
                let save_cloud_item = MenuItem::with_id(
                    app,
                    "menu-cloud-save",
                    "Save to Cloud...",
                    true,
                    Some("CmdOrCtrl+Shift+S"),
                )?;
                let history_restore_item = MenuItem::with_id(
                    app,
                    "menu-history-restore",
                    "Auto-Saves...",
                    true,
                    None::<&str>,
                )?;
                let metadata_item = MenuItem::with_id(
                    app,
                    "menu-metadata",
                    "Metadata Editor...",
                    true,
                    None::<&str>,
                )?;
                file_menu.append(&new_file_item)?;
                file_menu.append(&new_window_item)?;
                file_menu.append(&open_file_item)?;
                file_menu.append(&open_cloud_item)?;
                file_menu.append(&PredefinedMenuItem::separator(app)?)?;
                file_menu.append(&save_file_item)?;
                file_menu.append(&save_cloud_item)?;
                file_menu.append(&history_restore_item)?;
                file_menu.append(&PredefinedMenuItem::separator(app)?)?;
                file_menu.append(&metadata_item)?;

                // 3. Edit menu
                let edit_menu = Submenu::new(app, "Edit", true)?;
                let undo_item =
                    MenuItem::with_id(app, "menu-undo", "Undo", true, Some("CmdOrCtrl+Z"))?;
                let redo_item =
                    MenuItem::with_id(app, "menu-redo", "Redo", true, Some("CmdOrCtrl+Shift+Z"))?;
                let find_item =
                    MenuItem::with_id(app, "menu-find", "Find...", true, Some("CmdOrCtrl+F"))?;
                let replace_item = MenuItem::with_id(
                    app,
                    "menu-replace",
                    "Replace...",
                    true,
                    Some("CmdOrCtrl+H"),
                )?;
                let select_all_item = MenuItem::with_id(
                    app,
                    "menu-select-all",
                    "Select All",
                    true,
                    Some("CmdOrCtrl+A"),
                )?;
                edit_menu.append(&undo_item)?;
                edit_menu.append(&redo_item)?;
                edit_menu.append(&PredefinedMenuItem::separator(app)?)?;
                edit_menu.append(&find_item)?;
                edit_menu.append(&replace_item)?;
                edit_menu.append(&PredefinedMenuItem::separator(app)?)?;
                edit_menu.append(&PredefinedMenuItem::cut(app, None)?)?;
                edit_menu.append(&PredefinedMenuItem::copy(app, None)?)?;
                edit_menu.append(&PredefinedMenuItem::paste(app, None)?)?;
                edit_menu.append(&PredefinedMenuItem::separator(app)?)?;
                edit_menu.append(&select_all_item)?;

                // 4. Tools menu
                let tools_menu = Submenu::new(app, "Tools", true)?;

                let auto_segment_item = MenuItem::with_id(
                    app,
                    "menu-auto-segment",
                    "Auto Segment",
                    true,
                    Some("CmdOrCtrl+K"),
                )?;

                let segment_menu = Submenu::new(app, "Segmentation", true)?;
                let auto_segment_sub_item = MenuItem::with_id(
                    app,
                    "menu-auto-segment-sub",
                    "Auto Segment",
                    true,
                    None::<&str>,
                )?;
                let ruby_segment_item = MenuItem::with_id(
                    app,
                    "menu-ruby-segment",
                    "Ruby Segmentation",
                    true,
                    None::<&str>,
                )?;
                let adv_segment_item = MenuItem::with_id(
                    app,
                    "menu-advanced-segment",
                    "Advanced Segmentation...",
                    true,
                    None::<&str>,
                )?;
                let learned_splits_item = MenuItem::with_id(
                    app,
                    "menu-learned-splits",
                    "Learned Splits...",
                    true,
                    None::<&str>,
                )?;
                segment_menu.append(&auto_segment_sub_item)?;
                segment_menu.append(&ruby_segment_item)?;
                segment_menu.append(&adv_segment_item)?;
                segment_menu.append(&learned_splits_item)?;

                let sync_timestamps_item = MenuItem::with_id(
                    app,
                    "menu-sync-line-timestamps",
                    "Sync Line Timestamps",
                    true,
                    None::<&str>,
                )?;
                let auto_duet_item = MenuItem::with_id(
                    app,
                    "menu-auto-duet-singer",
                    "Auto Duet Based on Singer",
                    true,
                    None::<&str>,
                )?;
                let time_shift_item =
                    MenuItem::with_id(app, "menu-time-shift", "Time Shift...", true, None::<&str>)?;
                let time_stretch_item = MenuItem::with_id(
                    app,
                    "menu-time-stretch",
                    "Time Stretch...",
                    true,
                    None::<&str>,
                )?;
                let checklist_item = MenuItem::with_id(
                    app,
                    "menu-checklist",
                    "TTML Checklist...",
                    true,
                    Some("CmdOrCtrl+Shift+C"),
                )?;
                let review_item = MenuItem::with_id(
                    app,
                    "menu-review",
                    "Review TTML...",
                    true,
                    Some("CmdOrCtrl+Shift+R"),
                )?;
                let grammar_check_item = MenuItem::with_id(
                    app,
                    "menu-grammar-check",
                    "Grammar and Spelling Check...",
                    true,
                    None::<&str>,
                )?;
                let spotmatch_item = MenuItem::with_id(
                    app,
                    "menu-spotmatch",
                    "SpotMatch (Alternate Spotify IDs)...",
                    true,
                    Some("CmdOrCtrl+Shift+M"),
                )?;
                let latency_item = MenuItem::with_id(
                    app,
                    "menu-latency-test",
                    "Latency Test...",
                    true,
                    None::<&str>,
                )?;
                let download_audio_item = MenuItem::with_id(
                    app,
                    "menu-download-audio",
                    "Download Audio...",
                    true,
                    None::<&str>,
                )?;

                tools_menu.append(&auto_segment_item)?;
                tools_menu.append(&segment_menu)?;
                tools_menu.append(&sync_timestamps_item)?;
                tools_menu.append(&auto_duet_item)?;
                tools_menu.append(&PredefinedMenuItem::separator(app)?)?;
                tools_menu.append(&time_shift_item)?;
                tools_menu.append(&time_stretch_item)?;
                tools_menu.append(&PredefinedMenuItem::separator(app)?)?;
                tools_menu.append(&checklist_item)?;
                tools_menu.append(&review_item)?;
                tools_menu.append(&grammar_check_item)?;
                tools_menu.append(&spotmatch_item)?;
                tools_menu.append(&download_audio_item)?;
                tools_menu.append(&latency_item)?;

                // 5. Help menu
                let help_menu = Submenu::new(app, "Help", true)?;
                let start_guide_item =
                    MenuItem::with_id(app, "menu-start-guide", "Start Guide", true, None::<&str>)?;
                let github_item =
                    MenuItem::with_id(app, "menu-github", "GitHub", true, None::<&str>)?;
                let wiki_item =
                    MenuItem::with_id(app, "menu-wiki", "SpicyLyrics Guides", true, None::<&str>)?;
                let whats_new_item =
                    MenuItem::with_id(app, "menu-whats-new", "Key Features", true, None::<&str>)?;
                let changelog_item = MenuItem::with_id(
                    app,
                    "menu-changelog",
                    "Changelog & Updates",
                    true,
                    None::<&str>,
                )?;
                let about_item =
                    MenuItem::with_id(app, "menu-about", "About TTML Editor", true, None::<&str>)?;

                help_menu.append(&start_guide_item)?;
                help_menu.append(&github_item)?;
                help_menu.append(&wiki_item)?;
                help_menu.append(&PredefinedMenuItem::separator(app)?)?;
                help_menu.append(&whats_new_item)?;
                help_menu.append(&changelog_item)?;
                help_menu.append(&PredefinedMenuItem::separator(app)?)?;
                help_menu.append(&about_item)?;

                let menu = Menu::with_items(
                    app,
                    &[&app_menu, &file_menu, &edit_menu, &tools_menu, &help_menu],
                )?;
                app.set_menu(menu)?;

                let app_handle_clone = handle.clone();
                let app_handle_menu = handle.clone();
                app.on_menu_event(move |_app_h, event| {
                    let id = event.id().0.as_str();
                    if id == "menu-new-window" {
                        let handle_clone = app_handle_menu.clone();
                        tauri::async_runtime::spawn(async move {
                            let _ = create_new_window(handle_clone).await;
                        });
                    } else if id.starts_with("menu-") {
                        let target = app_handle_clone
                            .webview_windows()
                            .into_values()
                            .find(|w| w.is_focused().unwrap_or(false))
                            .or_else(|| app_handle_clone.get_webview_window("main"));
                        if let Some(win) = target {
                            let _ = win.emit(id, ());
                        } else {
                            let _ = app_handle_clone.emit(id, ());
                        }
                    }
                });

                let main_window = app.get_webview_window("main").unwrap();
                main_window.set_traffic_lights_inset(16.0, 20.0).unwrap();
                main_window.make_transparent().unwrap();
                let main_window_clone = main_window.clone();
                main_window.on_window_event(move |evt| {
                    if let tauri::WindowEvent::Resized(_) = evt {
                        main_window_clone
                            .set_traffic_lights_inset(16.0, 20.0)
                            .unwrap();
                    }
                });
            }

            // Clamp main window to the current monitor so a size saved on a larger external monitor
            // never overflows a laptop screen, and ensure it's shown after 1.5s as a safety fallback.
            #[cfg(desktop)]
            {
                use tauri::Manager;
                if let Some(main_window) = app.get_webview_window("main") {
                    clamp_window_to_monitor(&main_window);
                    let bridge_handle = app.handle().clone();
                    std::thread::spawn(move || {
                        use std::io::{Read, Write};
                        use std::net::TcpListener;
                        use tauri::Emitter;
                        let Ok(listener) = TcpListener::bind("127.0.0.1:45821") else {
                            return;
                        };
                        for stream in listener.incoming().flatten() {
                            let handle = bridge_handle.clone();
                            std::thread::spawn(move || {
                                let mut stream = stream;
                                let _ = stream.set_read_timeout(Some(Duration::from_secs(3)));
                                let mut buf = Vec::new();
                                let mut chunk = [0u8; 4096];
                                let mut content_length: usize = 0;
                                let mut header_end: Option<usize> = None;

                                while buf.len() < 2 * 1024 * 1024 {
                                    let Ok(n) = stream.read(&mut chunk) else {
                                        break;
                                    };
                                    if n == 0 {
                                        break;
                                    }
                                    buf.extend_from_slice(&chunk[..n]);
                                    if header_end.is_none() {
                                        if let Some(pos) = buf.windows(4).position(|w| w == b"\r\n\r\n") {
                                            header_end = Some(pos + 4);
                                            let headers = String::from_utf8_lossy(&buf[..pos]);
                                            for line in headers.lines() {
                                                if let Some(val) = line
                                                    .strip_prefix("Content-Length:")
                                                    .or_else(|| line.strip_prefix("content-length:"))
                                                {
                                                    content_length = val.trim().parse().unwrap_or(0);
                                                }
                                            }
                                        }
                                    }
                                    if let Some(end) = header_end {
                                        if buf.len() >= end + content_length {
                                            break;
                                        }
                                    }
                                }

                                let req_head = String::from_utf8_lossy(
                                    &buf[..header_end.unwrap_or(buf.len())],
                                );
                                let first_line = req_head.lines().next().unwrap_or("");
                                let cors = "Access-Control-Allow-Origin: *\r\nAccess-Control-Allow-Methods: POST, GET, OPTIONS\r\nAccess-Control-Allow-Headers: Content-Type\r\n";

                                if first_line.starts_with("OPTIONS ") {
                                    let resp = format!("HTTP/1.1 204 No Content\r\n{cors}Content-Length: 0\r\n\r\n");
                                    let _ = stream.write_all(resp.as_bytes());
                                    return;
                                }

                                if first_line.starts_with("GET /health") {
                                    let body = r#"{"ok":true}"#;
                                    let resp = format!(
                                        "HTTP/1.1 200 OK\r\n{cors}Content-Type: application/json\r\nContent-Length: {}\r\n\r\n{body}",
                                        body.len()
                                    );
                                    let _ = stream.write_all(resp.as_bytes());
                                    return;
                                }

                                if first_line.starts_with("POST /review") {
                                    if let Some(end) = header_end {
                                        let body_bytes = &buf[end..buf.len().min(end + content_length)];
                                        if let Ok(payload) = serde_json::from_slice::<serde_json::Value>(body_bytes) {
                                            if let Some(win) = handle.get_webview_window("main") {
                                                let _ = win.unminimize();
                                                let _ = win.show();
                                                let _ = win.set_focus();
                                            }
                                            let _ = handle.emit("equicord-review-ttml", payload);
                                            let body = r#"{"ok":true}"#;
                                            let resp = format!(
                                                "HTTP/1.1 200 OK\r\n{cors}Content-Type: application/json\r\nContent-Length: {}\r\n\r\n{body}",
                                                body.len()
                                            );
                                            let _ = stream.write_all(resp.as_bytes());
                                            return;
                                        }
                                    }
                                    let body = r#"{"ok":false}"#;
                                    let resp = format!(
                                        "HTTP/1.1 400 Bad Request\r\n{cors}Content-Type: application/json\r\nContent-Length: {}\r\n\r\n{body}",
                                        body.len()
                                    );
                                    let _ = stream.write_all(resp.as_bytes());
                                    return;
                                }

                                let resp = format!("HTTP/1.1 404 Not Found\r\n{cors}Content-Length: 0\r\n\r\n");
                                let _ = stream.write_all(resp.as_bytes());
                            });
                        }
                    });
                    let fallback_window = main_window.clone();
                    std::thread::spawn(move || {
                        std::thread::sleep(std::time::Duration::from_millis(1500));
                        if let Ok(is_visible) = fallback_window.is_visible() {
                            if !is_visible {
                                log::info!("Safety fallback triggered: force-showing main window");
                                let _ = fallback_window.show();
                                clamp_window_to_monitor(&fallback_window);
                            }
                        }
                    });
                }
            }

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_open_file_data,
            convert_audio_mp3_to_flac,
            set_discord_activity,
            clear_discord_activity,
            create_new_window,
            clamp_window_to_monitor_cmd,
            restart_app,
            fetch_apple_ttml,
            fetch_url,
            fetch_binary,
            save_audio_to_folder,
            downloader::downloader_available,
            downloader::download_media,
            downloader::search_media,
            downloader::cancel_download,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
