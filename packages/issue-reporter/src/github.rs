/*!
 * github app authentication (RS256 JWT via Web Crypto) and issue creation.
 */
use serde::{Deserialize, Serialize};
use worker::js_sys::{Array, ArrayBuffer, Function, Object, Promise, Reflect, Uint8Array};
use worker::wasm_bindgen::{JsCast, JsValue};
use worker::wasm_bindgen_futures::JsFuture;
use worker::{console_error, Date, Fetch, Headers, Method, Request, RequestInit};

use crate::format::FormattedIssue;

const GITHUB_API_VERSION: &str = "2022-11-28";
const USER_AGENT: &str = "lolcalc-issue-reporter";
const PEM_BEGIN_PKCS8: &str = "-----BEGIN PRIVATE KEY-----";
const PEM_END_PKCS8: &str = "-----END PRIVATE KEY-----";
const PEM_BEGIN_PKCS1: &str = "-----BEGIN RSA PRIVATE KEY-----";

const BASE64URL_ALPHABET: &[u8; 64] =
    b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

pub struct GitHubConfig {
    pub app_id: String,
    pub installation_id: String,
    pub private_key_pem: String,
    pub owner: String,
    pub repo: String,
}

pub struct CreatedGitHubIssue {
    pub number: u64,
    pub url: String,
}

#[derive(Serialize)]
struct JwtHeader<'a> {
    alg: &'a str,
    typ: &'a str,
}

#[derive(Serialize)]
struct JwtClaims<'a> {
    iat: u64,
    exp: u64,
    iss: &'a str,
}

#[derive(Serialize)]
struct AccessTokenRequest<'a> {
    repositories: [&'a str; 1],
    permissions: AccessTokenPermissions<'a>,
}

#[derive(Serialize)]
struct AccessTokenPermissions<'a> {
    issues: &'a str,
}

#[derive(Deserialize)]
struct AccessTokenResponse {
    token: String,
}

#[derive(Serialize)]
struct CreateIssueRequest<'a> {
    title: &'a str,
    body: &'a str,
    labels: &'a [String],
}

#[derive(Deserialize)]
struct CreateIssueResponse {
    number: u64,
    html_url: String,
}

fn base64url_encode(input: &[u8]) -> String {
    let mut out = String::with_capacity(input.len().div_ceil(3) * 4);
    for chunk in input.chunks(3) {
        let b0 = chunk[0];
        let b1 = if chunk.len() > 1 { chunk[1] } else { 0 };
        let b2 = if chunk.len() > 2 { chunk[2] } else { 0 };

        out.push(BASE64URL_ALPHABET[(b0 >> 2) as usize] as char);
        out.push(BASE64URL_ALPHABET[(((b0 & 0x03) << 4) | (b1 >> 4)) as usize] as char);
        if chunk.len() > 1 {
            out.push(BASE64URL_ALPHABET[(((b1 & 0x0F) << 2) | (b2 >> 6)) as usize] as char);
        }
        if chunk.len() > 2 {
            out.push(BASE64URL_ALPHABET[(b2 & 0x3F) as usize] as char);
        }
    }
    out
}

fn decode_base64_char(byte: u8) -> std::result::Result<u8, String> {
    match byte {
        b'A'..=b'Z' => Ok(byte - b'A'),
        b'a'..=b'z' => Ok(byte - b'a' + 26),
        b'0'..=b'9' => Ok(byte - b'0' + 52),
        b'+' => Ok(62),
        b'/' => Ok(63),
        _ => Err("Invalid base64 character in private key.".to_string()),
    }
}

fn base64_decode(input: &str) -> std::result::Result<Vec<u8>, String> {
    let cleaned: Vec<u8> = input.bytes().filter(|b| !b.is_ascii_whitespace()).collect();
    if cleaned.is_empty() || !cleaned.len().is_multiple_of(4) {
        return Err("Invalid base64 length in private key.".to_string());
    }

    let mut out = Vec::with_capacity((cleaned.len() / 4) * 3);
    let last_idx = cleaned.len() - 4;
    for (offset, chunk) in cleaned.as_chunks::<4>().0.iter().enumerate() {
        let is_last = offset * 4 == last_idx;
        let pad2 = chunk[2] == b'=';
        let pad3 = chunk[3] == b'=';

        if chunk[0] == b'=' || chunk[1] == b'=' {
            return Err("Invalid base64 padding in private key.".to_string());
        }
        if pad2 && !pad3 {
            return Err("Invalid base64 padding in private key.".to_string());
        }
        if (pad2 || pad3) && !is_last {
            return Err("Unexpected base64 padding before end of private key.".to_string());
        }

        let a = decode_base64_char(chunk[0])?;
        let b = decode_base64_char(chunk[1])?;
        out.push((a << 2) | (b >> 4));

        if !pad2 {
            let c = decode_base64_char(chunk[2])?;
            out.push((b << 4) | (c >> 2));
            if !pad3 {
                let d = decode_base64_char(chunk[3])?;
                out.push((c << 6) | d);
            }
        }
    }
    Ok(out)
}

/**
 * Extracts PKCS#8 DER bytes from a PEM string. Supports single-line secrets using
 * literal `\n` escapes and returns a clear conversion hint for PKCS#1 RSA keys.
 */
fn parse_pkcs8_pem(pem: &str) -> std::result::Result<Vec<u8>, String> {
    let normalized = pem
        .replace("\\r\\n", "\n")
        .replace("\\n", "\n")
        .replace("\r\n", "\n")
        .replace('\r', "\n");

    if normalized.contains(PEM_BEGIN_PKCS1) {
        return Err(
            "Private key is in PKCS#1 format; convert it to PKCS#8 with: openssl pkcs8 -topk8 -inform PEM -outform PEM -nocrypt -in key.pem -out key-pkcs8.pem"
                .to_string(),
        );
    }

    let start = normalized.find(PEM_BEGIN_PKCS8).ok_or_else(|| {
        "Missing PKCS#8 PRIVATE KEY header in GITHUB_APP_PRIVATE_KEY.".to_string()
    })? + PEM_BEGIN_PKCS8.len();
    let rest = &normalized[start..];
    let end = rest.find(PEM_END_PKCS8).ok_or_else(|| {
        "Missing PKCS#8 PRIVATE KEY footer in GITHUB_APP_PRIVATE_KEY.".to_string()
    })?;

    base64_decode(&rest[..end])
}

fn js_err(context: &str, err: JsValue) -> String {
    format!("{context}: {err:?}")
}

fn is_safe_path_segment(segment: &str) -> bool {
    !segment.is_empty()
        && segment != "."
        && segment != ".."
        && segment
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_' || b == b'.')
}

async fn sign_github_app_jwt(app_id: &str, pkcs8_pem: &str) -> std::result::Result<String, String> {
    let trimmed_app_id = app_id.trim();
    if trimmed_app_id.is_empty() {
        return Err("GITHUB_APP_ID is empty.".to_string());
    }

    let der_bytes = parse_pkcs8_pem(pkcs8_pem)?;
    let now_secs = Date::now().as_millis() / 1000;
    let header_json = serde_json::to_string(&JwtHeader {
        alg: "RS256",
        typ: "JWT",
    })
    .map_err(|e| e.to_string())?;
    let claims_json = serde_json::to_string(&JwtClaims {
        iat: now_secs.saturating_sub(60),
        exp: now_secs + 540,
        iss: trimmed_app_id,
    })
    .map_err(|e| e.to_string())?;

    let signing_input = format!(
        "{}.{}",
        base64url_encode(header_json.as_bytes()),
        base64url_encode(claims_json.as_bytes())
    );

    let global = worker::js_sys::global();
    let crypto = Reflect::get(&global, &JsValue::from_str("crypto"))
        .map_err(|e| js_err("Failed to access global crypto", e))?;
    let subtle = Reflect::get(&crypto, &JsValue::from_str("subtle"))
        .map_err(|e| js_err("Failed to access crypto.subtle", e))?;

    let import_key_fn: Function = Reflect::get(&subtle, &JsValue::from_str("importKey"))
        .map_err(|e| js_err("Failed to access crypto.subtle.importKey", e))?
        .dyn_into()
        .map_err(|_| "crypto.subtle.importKey is not a function.".to_string())?;

    let key_array = Uint8Array::from(der_bytes.as_slice());
    let algorithm = Object::new();
    Reflect::set(
        &algorithm,
        &JsValue::from_str("name"),
        &JsValue::from_str("RSASSA-PKCS1-v1_5"),
    )
    .map_err(|e| js_err("Failed to set key algorithm name", e))?;
    Reflect::set(
        &algorithm,
        &JsValue::from_str("hash"),
        &JsValue::from_str("SHA-256"),
    )
    .map_err(|e| js_err("Failed to set key algorithm hash", e))?;

    let usages = Array::new();
    usages.push(&JsValue::from_str("sign"));

    let import_args = Array::new();
    import_args.push(&JsValue::from_str("pkcs8"));
    import_args.push(&key_array);
    import_args.push(&algorithm);
    import_args.push(&JsValue::from_bool(false));
    import_args.push(&usages);

    let import_promise: Promise = import_key_fn
        .apply(&subtle, &import_args)
        .map_err(|e| js_err("crypto.subtle.importKey threw", e))?
        .dyn_into()
        .map_err(|_| "crypto.subtle.importKey did not return a Promise.".to_string())?;

    let crypto_key = JsFuture::from(import_promise)
        .await
        .map_err(|e| js_err("crypto.subtle.importKey rejected", e))?;

    let sign_fn: Function = Reflect::get(&subtle, &JsValue::from_str("sign"))
        .map_err(|e| js_err("Failed to access crypto.subtle.sign", e))?
        .dyn_into()
        .map_err(|_| "crypto.subtle.sign is not a function.".to_string())?;

    let data_array = Uint8Array::from(signing_input.as_bytes());
    let sign_promise: Promise = sign_fn
        .call3(
            &subtle,
            &JsValue::from_str("RSASSA-PKCS1-v1_5"),
            &crypto_key,
            &data_array,
        )
        .map_err(|e| js_err("crypto.subtle.sign threw", e))?
        .dyn_into()
        .map_err(|_| "crypto.subtle.sign did not return a Promise.".to_string())?;

    let sig_val = JsFuture::from(sign_promise)
        .await
        .map_err(|e| js_err("crypto.subtle.sign rejected", e))?;

    let sig_bytes = if let Ok(buf) = sig_val.clone().dyn_into::<ArrayBuffer>() {
        Uint8Array::new(&buf).to_vec()
    } else if let Ok(arr) = sig_val.dyn_into::<Uint8Array>() {
        arr.to_vec()
    } else {
        return Err("crypto.subtle.sign returned an unexpected buffer type.".to_string());
    };

    Ok(format!("{signing_input}.{}", base64url_encode(&sig_bytes)))
}

fn github_headers(bearer_token: &str) -> std::result::Result<Headers, String> {
    let headers = Headers::new();
    headers
        .set("Accept", "application/vnd.github+json")
        .map_err(|e| format!("Failed to set Accept header: {e}"))?;
    headers
        .set("Authorization", &format!("Bearer {bearer_token}"))
        .map_err(|e| format!("Failed to set Authorization header: {e}"))?;
    headers
        .set("User-Agent", USER_AGENT)
        .map_err(|e| format!("Failed to set User-Agent header: {e}"))?;
    headers
        .set("X-GitHub-Api-Version", GITHUB_API_VERSION)
        .map_err(|e| format!("Failed to set X-GitHub-Api-Version header: {e}"))?;
    headers
        .set("Content-Type", "application/json")
        .map_err(|e| format!("Failed to set Content-Type header: {e}"))?;
    Ok(headers)
}

async fn github_post_json(
    url: &str,
    bearer_token: &str,
    body_json: &str,
) -> std::result::Result<(u16, String), String> {
    let headers = github_headers(bearer_token)?;
    let mut init = RequestInit::new();
    init.with_method(Method::Post);
    init.with_headers(headers);
    init.with_body(Some(JsValue::from_str(body_json)));

    let req = Request::new_with_init(url, &init)
        .map_err(|e| format!("Failed to build GitHub API request: {e}"))?;
    let mut resp = Fetch::Request(req)
        .send()
        .await
        .map_err(|e| format!("GitHub API request failed: {e}"))?;
    let status = resp.status_code();
    let text = resp.text().await.unwrap_or_default();
    Ok((status, text))
}

/**
 * Exchanges a GitHub App RS256 JWT for an installation access token scoped to `issues:write`
 * on the configured repository, then creates the issue.
 */
pub async fn create_github_issue(
    config: &GitHubConfig,
    issue: &FormattedIssue,
) -> std::result::Result<CreatedGitHubIssue, String> {
    let installation_id = config.installation_id.trim();
    if installation_id.is_empty() || !installation_id.bytes().all(|b| b.is_ascii_digit()) {
        console_error!("Invalid GITHUB_INSTALLATION_ID format");
        return Err("Failed to authenticate with GitHub.".to_string());
    }

    let owner = config.owner.trim();
    let repo = config.repo.trim();
    if !is_safe_path_segment(owner) || !is_safe_path_segment(repo) {
        console_error!("Invalid GITHUB_OWNER or GITHUB_REPO configuration");
        return Err("Failed to authenticate with GitHub.".to_string());
    }

    let jwt = match sign_github_app_jwt(&config.app_id, &config.private_key_pem).await {
        Ok(token) => token,
        Err(err) => {
            console_error!("GitHub App JWT signing failed: {}", err);
            return Err("Failed to authenticate with GitHub.".to_string());
        }
    };

    let token_url =
        format!("https://api.github.com/app/installations/{installation_id}/access_tokens");
    let token_body = serde_json::to_string(&AccessTokenRequest {
        repositories: [repo],
        permissions: AccessTokenPermissions { issues: "write" },
    })
    .map_err(|e| {
        console_error!("Failed to serialize access token request: {}", e);
        "Failed to authenticate with GitHub.".to_string()
    })?;

    let (token_status, token_text) = match github_post_json(&token_url, &jwt, &token_body).await {
        Ok(res) => res,
        Err(err) => {
            console_error!("GitHub access token exchange failed: {}", err);
            return Err("Failed to authenticate with GitHub.".to_string());
        }
    };

    if !(200..300).contains(&token_status) {
        console_error!(
            "GitHub access token exchange returned HTTP {}: {}",
            token_status,
            token_text
        );
        return Err("Failed to authenticate with GitHub.".to_string());
    }

    let parsed_token: AccessTokenResponse = serde_json::from_str(&token_text).map_err(|e| {
        console_error!("Failed to parse GitHub access token response: {}", e);
        "Failed to authenticate with GitHub.".to_string()
    })?;

    let issue_url = format!("https://api.github.com/repos/{owner}/{repo}/issues");
    let issue_body = serde_json::to_string(&CreateIssueRequest {
        title: &issue.title,
        body: &issue.body,
        labels: &issue.labels,
    })
    .map_err(|e| {
        console_error!("Failed to serialize GitHub issue payload: {}", e);
        "Failed to create GitHub issue.".to_string()
    })?;

    let (issue_status, issue_text) =
        match github_post_json(&issue_url, &parsed_token.token, &issue_body).await {
            Ok(res) => res,
            Err(err) => {
                console_error!("GitHub issue creation request failed: {}", err);
                return Err("Failed to create GitHub issue.".to_string());
            }
        };

    if !(200..300).contains(&issue_status) {
        console_error!(
            "GitHub issue creation returned HTTP {}: {}",
            issue_status,
            issue_text
        );
        return Err("Failed to create GitHub issue.".to_string());
    }

    let created: CreateIssueResponse = serde_json::from_str(&issue_text).map_err(|e| {
        console_error!("Failed to parse GitHub issue creation response: {}", e);
        "Failed to create GitHub issue.".to_string()
    })?;

    Ok(CreatedGitHubIssue {
        number: created.number,
        url: created.html_url,
    })
}
