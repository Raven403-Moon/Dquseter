//! Minimal Discord IPC (RPC) client used for games Discord registers without
//! executables (it detects them via store integrations such as Steam/Xbox).
//! A connection opened with the game's application id that sets an activity for
//! the dummy's PID makes Discord show "Playing <game>". Closing the connection
//! clears the activity, so each connection is kept per dummy PID.

use once_cell::sync::OnceCell;
use serde_json::{json, Value};
use std::collections::HashMap;
use std::fs::File;
use std::io::{Read, Write};
use std::sync::Mutex;

static CONNECTIONS: OnceCell<Mutex<HashMap<u32, File>>> = OnceCell::new();

fn connections() -> &'static Mutex<HashMap<u32, File>> {
    CONNECTIONS.get_or_init(|| Mutex::new(HashMap::new()))
}

const OP_HANDSHAKE: u32 = 0;
const OP_FRAME: u32 = 1;

fn write_frame(pipe: &mut File, op: u32, payload: &Value) -> Result<(), String> {
    let body = payload.to_string().into_bytes();
    let mut frame = Vec::with_capacity(8 + body.len());
    frame.extend_from_slice(&op.to_le_bytes());
    frame.extend_from_slice(&(body.len() as u32).to_le_bytes());
    frame.extend_from_slice(&body);
    pipe.write_all(&frame).map_err(|e| format!("Discord IPC write failed: {}", e))
}

fn read_frame(pipe: &mut File) -> Result<(u32, Value), String> {
    let mut header = [0u8; 8];
    pipe.read_exact(&mut header)
        .map_err(|e| format!("Discord IPC read failed: {}", e))?;
    let op = u32::from_le_bytes([header[0], header[1], header[2], header[3]]);
    let len = u32::from_le_bytes([header[4], header[5], header[6], header[7]]) as usize;
    if len > 1 << 20 {
        return Err("Discord IPC frame too large".into());
    }
    let mut body = vec![0u8; len];
    pipe.read_exact(&mut body)
        .map_err(|e| format!("Discord IPC read failed: {}", e))?;
    let value = serde_json::from_slice(&body).unwrap_or(Value::Null);
    Ok((op, value))
}

fn open_pipe() -> Result<File, String> {
    #[cfg(target_os = "windows")]
    let base = r"\\.\pipe\discord-ipc-".to_string();
    #[cfg(not(target_os = "windows"))]
    let base = {
        let dir = std::env::var("XDG_RUNTIME_DIR")
            .or_else(|_| std::env::var("TMPDIR"))
            .unwrap_or_else(|_| "/tmp".into());
        format!("{}/discord-ipc-", dir.trim_end_matches('/'))
    };
    for i in 0..10 {
        if let Ok(f) = std::fs::OpenOptions::new()
            .read(true)
            .write(true)
            .open(format!("{}{}", base, i))
        {
            return Ok(f);
        }
    }
    Err("Discord desktop app is not running (no IPC pipe found)".into())
}

/// Connects as `app_id` and sets a "Playing" activity for `pid`. Blocking.
pub fn attach(app_id: &str, pid: u32) -> Result<(), String> {
    if app_id.is_empty() || !app_id.bytes().all(|b| b.is_ascii_digit()) {
        return Err(format!("Invalid app id: {}", app_id));
    }
    let mut pipe = open_pipe()?;
    write_frame(&mut pipe, OP_HANDSHAKE, &json!({ "v": 1, "client_id": app_id }))?;
    let (_, ready) = read_frame(&mut pipe)?;
    if ready.get("evt").and_then(Value::as_str) != Some("READY") {
        return Err(format!("Discord rejected the RPC handshake: {}", ready));
    }

    let start_ms = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0);
    write_frame(
        &mut pipe,
        OP_FRAME,
        &json!({
            "cmd": "SET_ACTIVITY",
            "nonce": format!("dq-{}", pid),
            "args": { "pid": pid, "activity": { "timestamps": { "start": start_ms } } }
        }),
    )?;
    let (_, reply) = read_frame(&mut pipe)?;
    if reply.get("evt").and_then(Value::as_str) == Some("ERROR") {
        return Err(format!("Discord rejected SET_ACTIVITY: {}", reply));
    }

    // Replacing an older connection for the same PID drops (closes) it.
    connections().lock().unwrap().insert(pid, pipe);
    Ok(())
}

/// Closes the RPC connection for `pid`, which clears its activity.
pub fn detach(pid: u32) {
    connections().lock().unwrap().remove(&pid);
}

pub fn detach_all() {
    if let Some(map) = CONNECTIONS.get() {
        map.lock().unwrap().clear();
    }
}

#[cfg(test)]
mod tests {
    /// Needs the Discord desktop app running: `cargo test rpc_ipc -- --ignored`.
    #[test]
    #[ignore]
    fn attach_and_detach_against_running_discord() {
        let pid = std::process::id();
        super::attach("1505320535268261888", pid).expect("attach");
        std::thread::sleep(std::time::Duration::from_secs(20));
        super::detach(pid);
    }
}
