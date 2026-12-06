//! Discord quest API calls for the optional "advanced" video-quest feature.
//!
//! The user's token is only ever sent to discord.com, and only for the two
//! endpoints below (list quests / report video progress). It is never logged.

use tauri_plugin_http::reqwest;

const API_BASE: &str = "https://discord.com/api/v9";
const USER_AGENT: &str = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 \
(KHTML, like Gecko) discord/1.0.9271 Chrome/134.0.6998.205 Electron/35.6.0 Safari/537.36";

enum Endpoint {
    CurrentQuests,
    VideoProgress(String),
}

fn parse_endpoint(method: &str, path: &str) -> Result<Endpoint, String> {
    match (method, path) {
        ("GET", "/quests/@me") => Ok(Endpoint::CurrentQuests),
        ("POST", p) => {
            let id = p
                .strip_prefix("/quests/")
                .and_then(|rest| rest.strip_suffix("/video-progress"))
                .filter(|id| !id.is_empty() && id.bytes().all(|b| b.is_ascii_digit()))
                .ok_or_else(|| format!("Endpoint not allowed: {} {}", method, path))?;
            Ok(Endpoint::VideoProgress(id.to_string()))
        }
        _ => Err(format!("Endpoint not allowed: {} {}", method, path)),
    }
}

fn build_client(proxy: Option<&str>) -> Result<reqwest::Client, String> {
    let mut builder = reqwest::Client::builder()
        .user_agent(USER_AGENT)
        .timeout(std::time::Duration::from_secs(20));
    if let Some(p) = proxy.map(str::trim).filter(|p| !p.is_empty()) {
        if !(p.starts_with("http://") || p.starts_with("https://")) {
            return Err("Proxy must start with http:// or https://".into());
        }
        let proxy = reqwest::Proxy::all(p).map_err(|e| format!("Invalid proxy: {}", e))?;
        builder = builder.proxy(proxy);
    }
    builder.build().map_err(|e| e.to_string())
}

/// Calls an allowed quest endpoint and returns the response body (JSON text).
pub async fn call(
    token: &str,
    proxy: Option<&str>,
    method: &str,
    path: &str,
    body: Option<String>,
) -> Result<String, String> {
    let token = token.trim();
    if token.is_empty() || token.chars().any(|c| c.is_whitespace() || c.is_control()) {
        return Err("Token is empty or malformed".into());
    }
    let endpoint = parse_endpoint(method, path)?;
    let client = build_client(proxy)?;

    let request = match &endpoint {
        Endpoint::CurrentQuests => client.get(format!("{}/quests/@me", API_BASE)),
        Endpoint::VideoProgress(id) => {
            let body = body.unwrap_or_else(|| "{}".into());
            // Only {"timestamp": <number>} is sent for video progress.
            let parsed: serde_json::Value =
                serde_json::from_str(&body).map_err(|e| format!("Invalid body: {}", e))?;
            let ts = parsed
                .get("timestamp")
                .and_then(|v| v.as_f64())
                .filter(|t| t.is_finite() && *t >= 0.0)
                .ok_or("Body must be {\"timestamp\": number}")?;
            client
                .post(format!("{}/quests/{}/video-progress", API_BASE, id))
                .header("Content-Type", "application/json")
                .body(serde_json::json!({ "timestamp": ts }).to_string())
        }
    };

    let response = request
        .header("Authorization", token)
        .send()
        .await
        .map_err(|e| format!("Request failed: {}", e.without_url()))?;
    let status = response.status();
    let text = response.text().await.unwrap_or_default();
    if status.is_success() {
        Ok(text)
    } else {
        let snippet: String = text.chars().take(300).collect();
        Err(format!("HTTP {}: {}", status.as_u16(), snippet))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_quest_endpoints_are_allowed() {
        assert!(matches!(parse_endpoint("GET", "/quests/@me"), Ok(Endpoint::CurrentQuests)));
        assert!(matches!(
            parse_endpoint("POST", "/quests/123/video-progress"),
            Ok(Endpoint::VideoProgress(id)) if id == "123"
        ));
        for (m, p) in [
            ("GET", "/users/@me"),
            ("POST", "/quests/123/claim-reward"),
            ("POST", "/quests/../users/video-progress"),
            ("POST", "/quests//video-progress"),
            ("DELETE", "/quests/@me"),
        ] {
            assert!(parse_endpoint(m, p).is_err(), "{} {}", m, p);
        }
    }
}
