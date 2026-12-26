/*!
 * Cloudflare Worker entrypoint for `POST /report-issue`.
 */
mod format;
mod github;

use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};
use worker::js_sys::{ArrayBuffer, Function, Promise, Reflect, Uint8Array};
use worker::wasm_bindgen::{JsCast, JsValue};
use worker::wasm_bindgen_futures::JsFuture;
use worker::{
    console_error, console_log, console_warn, event, Context, Env, Headers, Method, Request,
    Response, Result,
};

use crate::format::{format_issue, normalize_multiline, sanitize_single_line, ValidatedIssueInput};
use crate::github::{create_github_issue, GitHubConfig};

const REPORT_ISSUE_PATH: &str = "/report-issue";
const MAX_BODY_BYTES: usize = 256 * 1024;
const DEFAULT_ALLOWED_ORIGINS: &str = "https://lolcalc.app,https://asasinmode.github.io";
const DEFAULT_APP_BASE_URL: &str = "https://lolcalc.app";
const DEFAULT_GITHUB_OWNER: &str = "asasinmode";
const DEFAULT_GITHUB_REPO: &str = "lolcalc";
const RATE_LIMITER_BINDING: &str = "ISSUE_RATE_LIMITER";
const VALID_CATEGORIES: [&str; 4] = ["calculations", "feature", "ui", "other"];

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct ReportIssueRequest {
    #[serde(default)]
    title: String,
    #[serde(default)]
    category: String,
    #[serde(default)]
    message: String,
    #[serde(default)]
    contact: Option<String>,
    #[serde(default)]
    include_configuration: bool,
    #[serde(default)]
    configuration: Option<String>,
    #[serde(default)]
    app_version: Option<String>,
    #[serde(default)]
    patch_version: Option<String>,
    #[serde(default)]
    disclaimer_accepted: bool,
    #[serde(default)]
    website: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct SuccessResponse {
    number: u64,
    url: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    dry_run: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    truncated: Option<bool>,
}

#[derive(Serialize)]
struct ErrorResponse {
    error: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    fields: Option<BTreeMap<&'static str, &'static str>>,
}

#[derive(Serialize)]
struct DryRunLogPayload<'a> {
    title: &'a str,
    labels: &'a [String],
    body: &'a str,
}

enum BodyReadError {
    TooLarge,
    ReadFailed(String),
}

fn read_var_or_default(env: &Env, name: &str, default: &str) -> String {
    env.var(name)
        .ok()
        .map(|v| v.to_string())
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| default.to_string())
}

fn is_dry_run(env: &Env) -> bool {
    env.var("DRY_RUN")
        .ok()
        .map(|v| v.to_string())
        .is_some_and(|v| {
            let trimmed = v.trim();
            trimmed.eq_ignore_ascii_case("true") || trimmed == "1"
        })
}

fn parse_allowed_origins(raw: &str) -> Vec<String> {
    raw.split(',')
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
        .collect()
}

fn build_base_headers(allowed_origin: Option<&str>, vary_value: &str) -> Result<Headers> {
    let headers = Headers::new();
    headers.set("Cache-Control", "no-store")?;
    headers.set("Vary", vary_value)?;
    if let Some(origin) = allowed_origin {
        headers.set("Access-Control-Allow-Origin", origin)?;
    }
    Ok(headers)
}

fn json_response<T: Serialize>(
    status: u16,
    body: &T,
    allowed_origin: Option<&str>,
    extra_headers: &[(&str, &str)],
) -> Result<Response> {
    let headers = build_base_headers(allowed_origin, "Origin")?;
    headers.set("Content-Type", "application/json; charset=utf-8")?;
    for (name, value) in extra_headers {
        headers.set(name, value)?;
    }
    Ok(Response::from_json(body)?
        .with_status(status)
        .with_headers(headers))
}

fn error_response(
    status: u16,
    message: impl Into<String>,
    fields: Option<BTreeMap<&'static str, &'static str>>,
    allowed_origin: Option<&str>,
    extra_headers: &[(&str, &str)],
) -> Result<Response> {
    let payload = ErrorResponse {
        error: message.into(),
        fields,
    };
    json_response(status, &payload, allowed_origin, extra_headers)
}

fn is_json_content_type(header_value: Option<&str>) -> bool {
    let Some(raw) = header_value else {
        return false;
    };
    let media_type = raw.split(';').next().unwrap_or("").trim();
    media_type.eq_ignore_ascii_case("application/json")
}

fn client_ip(req: &Request) -> String {
    if let Ok(Some(ip)) = req.headers().get("cf-connecting-ip") {
        let trimmed = ip.trim();
        if !trimmed.is_empty() {
            return trimmed.to_string();
        }
    }
    if let Ok(Some(forwarded)) = req.headers().get("x-forwarded-for") {
        if let Some(first) = forwarded.split(',').next().map(str::trim) {
            if !first.is_empty() {
                return first.to_string();
            }
        }
    }
    "unknown".to_string()
}

async fn cancel_reader(reader: &JsValue) {
    if let Ok(cancel_val) = Reflect::get(reader, &JsValue::from_str("cancel")) {
        if let Ok(cancel_fn) = cancel_val.dyn_into::<Function>() {
            if let Ok(result) = cancel_fn.call0(reader) {
                if let Ok(promise) = result.dyn_into::<Promise>() {
                    let _ = JsFuture::from(promise).await;
                }
            }
        }
    }
}

/** reads the incoming request body up to `max_bytes` using the underlying JS `ReadableStream` reader so oversized requests are cancelled before JSON parsing. */
async fn read_body_limited(
    req: &Request,
    max_bytes: usize,
) -> std::result::Result<Vec<u8>, BodyReadError> {
    if let Ok(Some(content_length)) = req.headers().get("content-length") {
        if let Ok(declared_len) = content_length.trim().parse::<u64>() {
            if declared_len > max_bytes as u64 {
                return Err(BodyReadError::TooLarge);
            }
        }
    }

    let body_val = Reflect::get(req.inner(), &JsValue::from_str("body"))
        .map_err(|e| BodyReadError::ReadFailed(format!("Failed to access request body: {e:?}")))?;
    if body_val.is_null() || body_val.is_undefined() {
        return Ok(Vec::new());
    }

    let get_reader_fn: Function = Reflect::get(&body_val, &JsValue::from_str("getReader"))
        .map_err(|e| BodyReadError::ReadFailed(format!("Failed to access getReader: {e:?}")))?
        .dyn_into()
        .map_err(|_| BodyReadError::ReadFailed("body.getReader is not a function.".to_string()))?;

    let reader = get_reader_fn
        .call0(&body_val)
        .map_err(|e| BodyReadError::ReadFailed(format!("body.getReader threw: {e:?}")))?;

    let read_fn: Function = match Reflect::get(&reader, &JsValue::from_str("read"))
        .map_err(|e| BodyReadError::ReadFailed(format!("Failed to access reader.read: {e:?}")))
        .and_then(|val| {
            val.dyn_into::<Function>().map_err(|_| {
                BodyReadError::ReadFailed("reader.read is not a function.".to_string())
            })
        }) {
        Ok(func) => func,
        Err(err) => {
            cancel_reader(&reader).await;
            return Err(err);
        }
    };

    let mut out = Vec::new();
    loop {
        let promise: Promise = match read_fn
            .call0(&reader)
            .map_err(|e| BodyReadError::ReadFailed(format!("reader.read threw: {e:?}")))
            .and_then(|val| {
                val.dyn_into::<Promise>().map_err(|_| {
                    BodyReadError::ReadFailed("reader.read did not return a Promise.".to_string())
                })
            }) {
            Ok(p) => p,
            Err(err) => {
                cancel_reader(&reader).await;
                return Err(err);
            }
        };

        let chunk = match JsFuture::from(promise).await {
            Ok(val) => val,
            Err(e) => {
                cancel_reader(&reader).await;
                return Err(BodyReadError::ReadFailed(format!(
                    "reader.read rejected: {e:?}"
                )));
            }
        };

        let done = Reflect::get(&chunk, &JsValue::from_str("done"))
            .ok()
            .and_then(|v| v.as_bool())
            .unwrap_or(false);
        if done {
            break;
        }

        let value = match Reflect::get(&chunk, &JsValue::from_str("value")) {
            Ok(val) => val,
            Err(e) => {
                cancel_reader(&reader).await;
                return Err(BodyReadError::ReadFailed(format!(
                    "Missing chunk value: {e:?}"
                )));
            }
        };
        if value.is_null() || value.is_undefined() {
            continue;
        }

        let bytes = if let Ok(arr) = value.clone().dyn_into::<Uint8Array>() {
            arr
        } else if let Ok(buf) = value.dyn_into::<ArrayBuffer>() {
            Uint8Array::new(&buf)
        } else {
            cancel_reader(&reader).await;
            return Err(BodyReadError::ReadFailed(
                "Unexpected stream chunk type.".to_string(),
            ));
        };
        let chunk_len = bytes.length() as usize;
        if chunk_len == 0 {
            continue;
        }
        if out.len().saturating_add(chunk_len) > max_bytes {
            cancel_reader(&reader).await;
            return Err(BodyReadError::TooLarge);
        }

        let start = out.len();
        out.resize(start + chunk_len, 0);
        bytes.copy_to(&mut out[start..]);
    }

    Ok(out)
}

#[event(fetch)]
pub async fn fetch(req: Request, env: Env, _ctx: Context) -> Result<Response> {
    if req.path() != REPORT_ISSUE_PATH {
        return error_response(404, "Not found.", None, None, &[]);
    }

    let origin_header = req
        .headers()
        .get("origin")?
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty());
    let allowed_origins = parse_allowed_origins(&read_var_or_default(
        &env,
        "ALLOWED_ORIGINS",
        DEFAULT_ALLOWED_ORIGINS,
    ));
    let allowed_origin = origin_header
        .as_deref()
        .filter(|origin| allowed_origins.iter().any(|allowed| allowed == origin));

    match req.method() {
        Method::Options => {
            if origin_header.is_some() && allowed_origin.is_none() {
                return error_response(403, "Origin not allowed.", None, None, &[]);
            }
            let headers = build_base_headers(
                allowed_origin,
                "Origin, Access-Control-Request-Method, Access-Control-Request-Headers",
            )?;
            if allowed_origin.is_some() {
                headers.set("Access-Control-Allow-Methods", "POST, OPTIONS")?;
                headers.set("Access-Control-Allow-Headers", "Content-Type")?;
                headers.set("Access-Control-Max-Age", "86400")?;
            } else {
                headers.set("Allow", "POST, OPTIONS")?;
            }
            return Ok(Response::empty()?.with_status(204).with_headers(headers));
        }
        Method::Post => {}
        _ => {
            return error_response(
                405,
                "Method not allowed.",
                None,
                allowed_origin,
                &[("Allow", "POST, OPTIONS")],
            );
        }
    }

    if origin_header.is_some() && allowed_origin.is_none() {
        return error_response(403, "Origin not allowed.", None, None, &[]);
    }

    let content_type = req.headers().get("content-type")?;
    if !is_json_content_type(content_type.as_deref()) {
        return error_response(
            415,
            "Content-Type must be application/json.",
            None,
            allowed_origin,
            &[],
        );
    }

    let dry_run = is_dry_run(&env);

    match env.rate_limiter(RATE_LIMITER_BINDING) {
        Ok(limiter) => {
            let key = format!("report-issue:{}", client_ip(&req));
            match limiter.limit(key).await {
                Ok(outcome) => {
                    if !outcome.success {
                        return error_response(
                            429,
                            "Too many requests. Please wait a minute and try again.",
                            None,
                            allowed_origin,
                            &[("Retry-After", "60")],
                        );
                    }
                }
                Err(err) => {
                    if dry_run {
                        console_warn!("Rate limiter check failed in dry-run mode: {}", err);
                    } else {
                        console_error!("Rate limiter check failed: {}", err);
                        return error_response(
                            500,
                            "Rate limiter error.",
                            None,
                            allowed_origin,
                            &[],
                        );
                    }
                }
            }
        }
        Err(err) => {
            if dry_run {
                console_warn!("Rate limiter binding unavailable in dry-run mode: {}", err);
            } else {
                console_error!(
                    "Missing rate limiter binding {}: {}",
                    RATE_LIMITER_BINDING,
                    err
                );
                return error_response(
                    500,
                    "Rate limiter binding is not configured.",
                    None,
                    allowed_origin,
                    &[],
                );
            }
        }
    }

    let body_bytes = match read_body_limited(&req, MAX_BODY_BYTES).await {
        Ok(bytes) => bytes,
        Err(BodyReadError::TooLarge) => {
            return error_response(
                413,
                "Request body exceeds the 256 KB limit.",
                None,
                allowed_origin,
                &[],
            );
        }
        Err(BodyReadError::ReadFailed(err)) => {
            console_error!("Failed to read request body: {}", err);
            return error_response(
                400,
                "Failed to read request body.",
                None,
                allowed_origin,
                &[],
            );
        }
    };

    let payload: ReportIssueRequest = match serde_json::from_slice(&body_bytes) {
        Ok(parsed) => parsed,
        Err(_) => {
            return error_response(400, "Invalid JSON payload.", None, allowed_origin, &[]);
        }
    };

    let owner = read_var_or_default(&env, "GITHUB_OWNER", DEFAULT_GITHUB_OWNER);
    let repo = read_var_or_default(&env, "GITHUB_REPO", DEFAULT_GITHUB_REPO);

    /* Silent honeypot: pretend success without logging or opening an issue. */
    if payload
        .website
        .as_deref()
        .map(str::trim)
        .is_some_and(|s| !s.is_empty())
    {
        return json_response(
            201,
            &SuccessResponse {
                number: 0,
                url: format!("https://github.com/{owner}/{repo}/issues"),
                dry_run: None,
                truncated: None,
            },
            allowed_origin,
            &[],
        );
    }

    let mut fields: BTreeMap<&'static str, &'static str> = BTreeMap::new();
    let clean_title = sanitize_single_line(&payload.title);
    if clean_title.is_empty() {
        fields.insert("title", "Title is required.");
    }
    let trimmed_category = payload.category.trim();
    if !VALID_CATEGORIES.contains(&trimmed_category) {
        fields.insert(
            "category",
            "Category must be one of: calculations, feature, ui, other.",
        );
    }
    let clean_message = normalize_multiline(&payload.message);
    if clean_message.is_empty() {
        fields.insert("message", "Message is required.");
    }
    if !payload.disclaimer_accepted {
        fields.insert(
            "disclaimerAccepted",
            "You must acknowledge that this opens a public GitHub issue.",
        );
    }

    if !fields.is_empty() {
        return error_response(400, "Validation failed.", Some(fields), allowed_origin, &[]);
    }

    let app_base_url = read_var_or_default(&env, "APP_BASE_URL", DEFAULT_APP_BASE_URL);
    let formatted = format_issue(&ValidatedIssueInput {
        title: &clean_title,
        category: trimmed_category,
        message: &clean_message,
        contact: payload.contact.as_deref(),
        include_configuration: payload.include_configuration,
        configuration: payload.configuration.as_deref(),
        app_version: payload.app_version.as_deref(),
        patch_version: payload.patch_version.as_deref(),
        app_base_url: &app_base_url,
    });

    if dry_run {
        let log_payload = DryRunLogPayload {
            title: &formatted.title,
            labels: &formatted.labels,
            body: &formatted.body,
        };
        let log_json = serde_json::to_string_pretty(&log_payload).unwrap_or_default();
        console_log!(
            "[dry-run] Would create GitHub issue in {}/{}:\n{}",
            owner,
            repo,
            log_json
        );

        return json_response(
            201,
            &SuccessResponse {
                number: 0,
                url: format!("https://github.com/{owner}/{repo}/issues/0"),
                dry_run: Some(true),
                truncated: formatted.truncated.then_some(true),
            },
            allowed_origin,
            &[],
        );
    }

    let app_id = match env.secret("GITHUB_APP_ID") {
        Ok(s) => s.to_string(),
        Err(_) => {
            console_error!("Missing secret GITHUB_APP_ID");
            return error_response(
                502,
                "Issue reporter is not configured.",
                None,
                allowed_origin,
                &[],
            );
        }
    };
    let installation_id = match env.secret("GITHUB_INSTALLATION_ID") {
        Ok(s) => s.to_string(),
        Err(_) => {
            console_error!("Missing secret GITHUB_INSTALLATION_ID");
            return error_response(
                502,
                "Issue reporter is not configured.",
                None,
                allowed_origin,
                &[],
            );
        }
    };
    let private_key_pem = match env.secret("GITHUB_APP_PRIVATE_KEY") {
        Ok(s) => s.to_string(),
        Err(_) => {
            console_error!("Missing secret GITHUB_APP_PRIVATE_KEY");
            return error_response(
                502,
                "Issue reporter is not configured.",
                None,
                allowed_origin,
                &[],
            );
        }
    };

    let gh_config = GitHubConfig {
        app_id,
        installation_id,
        private_key_pem,
        owner,
        repo,
    };

    match create_github_issue(&gh_config, &formatted).await {
        Ok(created) => json_response(
            201,
            &SuccessResponse {
                number: created.number,
                url: created.url,
                dry_run: None,
                truncated: formatted.truncated.then_some(true),
            },
            allowed_origin,
            &[],
        ),
        Err(err) => error_response(502, err, None, allowed_origin, &[]),
    }
}
