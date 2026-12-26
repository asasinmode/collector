/*!
 * Formatting and UTF-8-safe truncation for GitHub issues submitted from lolcalc.app.
 */

pub const MAX_TITLE_CHARS: usize = 256;
pub const MAX_CONTACT_CHARS: usize = 500;
pub const MAX_VERSION_CHARS: usize = 64;
pub const MAX_COMPACT_CONFIG_CHARS: usize = 4_000;
pub const MAX_BODY_CHARS: usize = 65_536;

const DEFAULT_APP_BASE_URL: &str = "https://lolcalc.app";
const MESSAGE_HEADER: &str = "## Message\n\n";
const MESSAGE_TRUNCATED_NOTICE: &str = "\n\n_(message was truncated, too long)_";
const CONFIG_EMPTY_ITEM: &str = "- **Configuration:** _(no saved configuration was found)_";
const CONFIG_OMITTED_ITEM: &str =
    "- **Configuration:** _(configuration exceeded 4,000, omitted because too long)_";

pub struct ValidatedIssueInput<'a> {
    pub title: &'a str,
    pub category: &'a str,
    pub message: &'a str,
    pub contact: Option<&'a str>,
    pub include_configuration: bool,
    pub configuration: Option<&'a str>,
    pub app_version: Option<&'a str>,
    pub patch_version: Option<&'a str>,
    pub app_base_url: &'a str,
}

pub struct FormattedIssue {
    pub title: String,
    pub body: String,
    pub labels: Vec<String>,
    pub truncated: bool,
}

/** truncates `input` to at most `max_chars` Unicode scalar values on a valid UTF-8 boundary, appending `...` when truncated and `max_chars > 3`. */
fn truncate_chars(input: &str, max_chars: usize) -> (String, bool) {
    if input.chars().count() <= max_chars {
        return (input.to_string(), false);
    }

    if max_chars <= 3 {
        let end = input
            .char_indices()
            .nth(max_chars)
            .map(|(idx, _)| idx)
            .unwrap_or(input.len());
        return (input[..end].to_string(), true);
    }

    let keep = max_chars - 3;
    let end = input
        .char_indices()
        .nth(keep)
        .map(|(idx, _)| idx)
        .unwrap_or(input.len());
    let mut out = String::with_capacity(end + 3);
    out.push_str(&input[..end]);
    out.push_str("...");
    (out, true)
}

/** normalizes a value onto a single line by replacing ASCII control characters with spaces and collapsing consecutive whitespace. */
pub fn sanitize_single_line(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    let mut prev_space = true;
    for ch in input.chars() {
        if ch.is_ascii_control() || ch.is_whitespace() {
            if !prev_space {
                out.push(' ');
                prev_space = true;
            }
        } else {
            out.push(ch);
            prev_space = false;
        }
    }
    if out.ends_with(' ') {
        out.pop();
    }
    out
}

/** normalizes CRLF and CR line endings to LF, strips non-whitespace ASCII control characters (keeping `\n` and `\t`), and trims outer whitespace. */
pub fn normalize_multiline(input: &str) -> String {
    let normalized = input.replace("\r\n", "\n").replace('\r', "\n");
    let cleaned: String = normalized
        .chars()
        .filter(|ch| !ch.is_ascii_control() || matches!(ch, '\n' | '\t'))
        .collect();
    cleaned.trim().to_string()
}

fn longest_backtick_run(value: &str) -> usize {
    let mut longest = 0;
    let mut current = 0;
    for ch in value.chars() {
        if ch == '`' {
            current += 1;
            if current > longest {
                longest = current;
            }
        } else {
            current = 0;
        }
    }
    longest
}

/** wraps `value` in a markdown inline code span using enough backticks so embedded backticks, HTML tags, or @mentions cannot break formatting or trigger pings. */
fn markdown_inline_code(value: &str) -> String {
    let delim = "`".repeat(longest_backtick_run(value) + 1);
    let needs_pad = !value.is_empty()
        && (value.starts_with('`')
            || value.ends_with('`')
            || value.starts_with(' ')
            || value.ends_with(' '));
    if needs_pad {
        format!("{delim} {value} {delim}")
    } else {
        format!("{delim}{value}{delim}")
    }
}

/** returns a markdown backtick fence guaranteed to be at least 3 chars long and longer than any contiguous run of backticks inside `value`. */
fn markdown_code_fence(value: &str) -> String {
    "`".repeat(longest_backtick_run(value).max(2) + 1)
}

/** percent-encodes characters that could break a markdown `[label](url)` link while leaving standard `URLSearchParams` output untouched. */
fn encode_url_query_for_markdown(query: &str) -> String {
    let mut out = String::with_capacity(query.len());
    let mut buf = [0u8; 4];
    for ch in query.chars() {
        if ch.is_control() {
            continue;
        }
        let should_encode = ch.is_whitespace()
            || matches!(
                ch,
                '(' | ')' | '[' | ']' | '<' | '>' | '\\' | '`' | '"' | '\''
            );
        if should_encode {
            for byte in ch.encode_utf8(&mut buf).as_bytes() {
                use std::fmt::Write;
                let _ = write!(&mut out, "%{byte:02X}");
            }
        } else {
            out.push(ch);
        }
    }
    out
}

/**
 * formats validated user input into a GitHub issue payload while respecting GitHub's
 * 256-char title limit and 65,536-char body limit with deterministic priority:
 * 1. fixed headers, metadata, and truncation notices (soft-capping contact and versions).
 * 2. compact configuration URL (<= 4,000 chars) reserved before message.
 * 3. message body using remaining budget.
 * 4. long configuration (> 4,000 chars) inside `<details>` only if it fits alongside message.
 */
pub fn format_issue(input: &ValidatedIssueInput<'_>) -> FormattedIssue {
    let mut truncated = false;

    /* step 1: title, labels, and metadata */
    let clean_title = sanitize_single_line(input.title);
    let (title, title_truncated) = truncate_chars(&clean_title, MAX_TITLE_CHARS);
    truncated |= title_truncated;

    let labels = vec![input.category.to_string(), "from-website".to_string()];

    let raw_app_version = input
        .app_version
        .map(sanitize_single_line)
        .filter(|s| !s.is_empty());
    let app_version = match raw_app_version {
        Some(v) => {
            let (capped, was_truncated) = truncate_chars(&v, MAX_VERSION_CHARS);
            truncated |= was_truncated;
            capped
        }
        None => "unknown".to_string(),
    };

    let patch_version = input
        .patch_version
        .map(sanitize_single_line)
        .filter(|s| !s.is_empty())
        .map(|v| {
            let (capped, was_truncated) = truncate_chars(&v, MAX_VERSION_CHARS);
            truncated |= was_truncated;
            capped
        });

    let contact = input
        .contact
        .map(sanitize_single_line)
        .filter(|s| !s.is_empty())
        .map(|c| {
            let (capped, was_truncated) = truncate_chars(&c, MAX_CONTACT_CHARS);
            truncated |= was_truncated;
            (capped, was_truncated)
        });

    let mut metadata_section = String::from("## Metadata\n\n");
    metadata_section.push_str(&format!(
        "- **Category:** {}\n",
        markdown_inline_code(input.category)
    ));
    metadata_section.push_str(&format!(
        "- **App version:** {}\n",
        markdown_inline_code(&app_version)
    ));
    if let Some(patch) = &patch_version {
        metadata_section.push_str(&format!(
            "- **Patch version:** {}\n",
            markdown_inline_code(patch)
        ));
    }
    if let Some((contact_value, contact_truncated)) = &contact {
        let suffix = if *contact_truncated {
            " (truncated)"
        } else {
            ""
        };
        metadata_section.push_str(&format!(
            "- **Contact:** {}{suffix}\n",
            markdown_inline_code(contact_value)
        ));
    }
    /* remove trailing newline so section joining is consistent. */
    metadata_section.pop();

    /* step 2: classify configuration and fold compact/empty states into metadata */
    let base_url = input.app_base_url.trim().trim_end_matches('/');
    let base_url = if base_url.is_empty() {
        DEFAULT_APP_BASE_URL
    } else {
        base_url
    };

    let normalized_config = if input.include_configuration {
        input
            .configuration
            .unwrap_or("")
            .trim()
            .trim_start_matches('?')
            .to_string()
    } else {
        String::new()
    };

    let mut long_config: Option<&str> = None;
    let mut reserved_config_chars: usize = 0;

    if input.include_configuration {
        if normalized_config.is_empty() {
            metadata_section.push('\n');
            metadata_section.push_str(CONFIG_EMPTY_ITEM);
        } else {
            let encoded_query = encode_url_query_for_markdown(&normalized_config);
            if encoded_query.is_empty() {
                metadata_section.push('\n');
                metadata_section.push_str(CONFIG_EMPTY_ITEM);
            } else if normalized_config.chars().count() <= MAX_COMPACT_CONFIG_CHARS
                && encoded_query.chars().count() <= MAX_COMPACT_CONFIG_CHARS
            {
                metadata_section.push_str(&format!(
                    "\n- **Configuration:** [Open configuration]({base_url}/?{encoded_query})"
                ));
            } else {
                /* reserve the omitted notice while budgeting the message body. */
                reserved_config_chars = 1 + CONFIG_OMITTED_ITEM.chars().count();
                long_config = Some(normalized_config.as_str());
            }
        }
    }

    /* step 3: allocate remaining budget to message */
    let normalized_message = normalize_multiline(input.message);
    let fixed_overhead_chars = MESSAGE_HEADER.chars().count()
        + 2
        + metadata_section.chars().count()
        + reserved_config_chars;
    let available_for_message = MAX_BODY_CHARS.saturating_sub(fixed_overhead_chars);

    let message_body = if normalized_message.chars().count() <= available_for_message {
        normalized_message
    } else {
        truncated = true;
        let notice_chars = MESSAGE_TRUNCATED_NOTICE.chars().count();
        let max_msg_chars = available_for_message.saturating_sub(notice_chars);
        let (capped, _) = truncate_chars(&normalized_message, max_msg_chars);
        let mut out = capped;
        out.push_str(MESSAGE_TRUNCATED_NOTICE);
        out
    };

    let mut body = String::with_capacity(
        MESSAGE_HEADER.len()
            + message_body.len()
            + 2
            + metadata_section.len()
            + reserved_config_chars,
    );
    body.push_str(MESSAGE_HEADER);
    body.push_str(&message_body);
    body.push_str("\n\n");
    body.push_str(&metadata_section);

    /* step 4: attach collapsible long configuration below the metadata list if it fits */
    if let Some(config) = long_config {
        let fence = markdown_code_fence(config);
        let details_block = format!(
            "<details>\n<summary>Configuration query string (exceeded 4,000 characters)</summary>\n\n{fence}text\n{config}\n{fence}\n\n</details>"
        );
        let base_body_chars = body.chars().count();
        let details_chars = details_block.chars().count();
        if base_body_chars + 2 + details_chars <= MAX_BODY_CHARS {
            body.push_str("\n\n");
            body.push_str(&details_block);
        } else {
            body.push('\n');
            body.push_str(CONFIG_OMITTED_ITEM);
            truncated = true;
        }
    }

    FormattedIssue {
        title,
        body,
        labels,
        truncated,
    }
}
