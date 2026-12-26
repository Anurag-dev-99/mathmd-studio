(function (global) {
    "use strict";

    const KATEX_CDN_CSS = "https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css";
    const KATEX_CDN_CSS_SRI = "sha384-nB0miv6/jRmo5UMMR1wu3Gz6NLsoTkbqJghGIsx//Rlm+ZU03BU6SQNC66uf4l5+";
    const KATEX_CDN_JS = "https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js";
    const KATEX_CDN_JS_SRI = "sha384-7zkQWkzuo3B5mTepMUcHkMB5jZaolc2xDwL6VFqjFALcbeS9Ggm/Yr2r3Dy4lfFg";
    const MERMAID_CDN_JS = "https://cdn.jsdelivr.net/npm/mermaid@11.4.1/dist/mermaid.min.js";
    const MERMAID_CDN_JS_SRI = "sha384-rbtjAdnIQE/aQJGEgXrVUlMibdfTSa4PQju4HDhN3sR2PmaKFzhEafuePsl9H/9I";
    const DEVANAGARI_FONT_CSS = "https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;600;700&display=swap";
    const PDF_WORKER_URL = "https://delicate-mud-7800.nanurag441.workers.dev/pdf";
    // Paste your public Cloudflare Turnstile Site Key here once created:
    const TURNSTILE_SITE_KEY = "0x4AAAAAAHCxWxq1nybM32Gu";

    function hasDevanagari(text) {
        return /[\u0900-\u097F]/.test(String(text || ""));
    }

    function escapeAttr(str) {
        return String(str)
            .replace(/&/g, "&amp;")
            .replace(/"/g, "&quot;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;");
    }

    function escapeHtmlText(str) {
        return String(str)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;");
    }

    function slugifyStem(title) {
        const slug = String(title || "")
            .normalize("NFC")
            .trim()
            .toLowerCase()
            .replace(/[^\p{L}\p{N}\p{M}]+/gu, "-")
            .replace(/^-+|-+$/g, "")
            .slice(0, 80);
        return slug || "mathmd-notes";
    }

    function slugifyFilename(title) {
        return slugifyStem(title) + ".html";
    }

    function slugifyPdfFilename(title, mode) {
        const base = slugifyStem(title);
        return mode === "mobile" ? `${base}_mobile.pdf` : `${base}.pdf`;
    }

    function getOriginFromHref(href) {
        try {
            const origin = new URL(href).origin;
            return origin && origin !== "null" ? origin : "";
        } catch (_) {
            return "";
        }
    }

    // Shared document CSS used by both the Responsive HTML Archive and Print PDF templates
    const BASE_SHARED_CSS = `
        :root {
            --bg-base: #131314;
            --bg-sidebar: #1e1f20;
            --bg-card: #1e1f20;
            --bg-code: #0f0f10;
            --bg-inline-code: #2d2f31;
            --border-color: #444746;
            --border-muted: #2f3032;
            --text-primary: #e3e3e3;
            --text-secondary: #c4c7c5;
            --text-muted: #8e918f;
            --accent: #8ab4f8;
            --accent-hover: #a8c7fa;
            --accent-bg: rgba(138, 180, 248, 0.08);
            --math-color: #fde293;
            --math-block-color: #f1f3f4;
            --surface-subtle: rgba(255, 255, 255, 0.01);
            --surface-row-alt: rgba(255, 255, 255, 0.015);
            --surface-math-block: rgba(255, 255, 255, 0.025);
            --surface-table-head: rgba(138, 180, 248, 0.1);
            --surface-card-head: rgba(138, 180, 248, 0.11);
            --surface-card: rgba(255, 255, 255, 0.025);
            --surface-quote: rgba(138, 180, 248, 0.06);
            --h4-color: #e8eaed;
            --code-inline-color: #e5c07b;
            --dot-pattern: rgba(255, 255, 255, 0.015);
            --font-sans: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Noto Sans Devanagari", "Helvetica Neue", Arial, sans-serif;
            --font-mono: ui-monospace, SFMono-Regular, SF Pro Mono, Menlo, Monaco, Consolas, "Liberation Mono", monospace;
        }

        body.theme-light {
            --bg-base: #f8fafc;
            --bg-sidebar: #f1f5f9;
            --bg-card: #ffffff;
            --bg-code: #f6f8fa;
            --bg-inline-code: #eef2f6;
            --border-color: #cbd5e1;
            --border-muted: #e2e8f0;
            --text-primary: #0f172a;
            --text-secondary: #334155;
            --text-muted: #64748b;
            --accent: #1a56db;
            --accent-hover: #1e40af;
            --accent-bg: rgba(26, 86, 219, 0.09);
            --math-color: #0f172a;
            --math-block-color: #0f172a;
            --surface-subtle: #ffffff;
            --surface-row-alt: #f8fafc;
            --surface-math-block: #f8fafc;
            --surface-table-head: #eef4fc;
            --surface-card-head: #eef4fc;
            --surface-card: #ffffff;
            --surface-quote: #f1f5f9;
            --h4-color: #1e293b;
            --code-inline-color: #b45309;
            --dot-pattern: rgba(15, 23, 42, 0.035);
        }

        * { box-sizing: border-box; margin: 0; padding: 0; }
        html { max-width: 100%; overflow-x: hidden; }

        body {
            background-color: var(--bg-base);
            background-image: radial-gradient(var(--dot-pattern) 1px, transparent 0);
            background-size: 24px 24px;
            color: var(--text-primary);
            font-family: var(--font-sans);
            font-size: 15px;
            line-height: 1.6;
            letter-spacing: 0.2px;
            display: flex;
            min-height: 100vh;
            max-width: 100%;
            overflow-x: hidden;
            -webkit-text-size-adjust: 100%;
        }

        .app-container { display: flex; width: 100%; min-width: 0; max-width: 100%; }

        .sidebar {
            width: 300px;
            background-color: var(--bg-sidebar);
            border-right: 1px solid var(--border-color);
            position: fixed;
            top: 0; bottom: 0; left: 0;
            z-index: 100;
            display: flex;
            flex-direction: column;
            user-select: none;
        }
        .sidebar-header { padding: 24px; border-bottom: 1px solid var(--border-muted); flex-shrink: 0; }
        .logo-area { display: flex; align-items: center; gap: 12px; margin-bottom: 16px; }
        .logo-icon { color: var(--accent); flex-shrink: 0; }
        .logo-title { font-size: 16px; font-weight: 600; letter-spacing: 0.5px; color: var(--text-primary); }
        .sidebar-close-btn {
            display: none;
            margin-left: auto;
            align-items: center;
            justify-content: center;
            width: 36px;
            height: 36px;
            border-radius: 8px;
            border: 1px solid var(--border-muted);
            background-color: rgba(128, 128, 128, 0.08);
            color: var(--text-secondary);
            cursor: pointer;
            flex-shrink: 0;
            transition: background-color 0.2s, color 0.2s, border-color 0.2s;
            -webkit-tap-highlight-color: transparent;
        }
        .sidebar-close-btn:hover { background-color: rgba(128, 128, 128, 0.16); color: var(--text-primary); border-color: var(--border-color); }
        .sidebar-close-btn:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }

        .search-wrapper { position: relative; }
        .search-input {
            width: 100%;
            background-color: var(--bg-base);
            border: 1px solid var(--border-color);
            border-radius: 8px;
            padding: 10px 32px 10px 36px;
            color: var(--text-primary);
            font-size: 13px;
            outline: none;
            user-select: text;
            -webkit-user-select: text;
            transition: border-color 0.2s, box-shadow 0.2s;
        }
        .search-input::-webkit-search-cancel-button,
        .search-input::-webkit-search-decoration { -webkit-appearance: none; appearance: none; }
        .search-input:focus { border-color: var(--accent); box-shadow: 0 0 0 2px var(--accent-bg); }
        .search-icon { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); color: var(--text-muted); pointer-events: none; }
        .search-clear-btn {
            display: none;
            position: absolute;
            right: 6px;
            top: 50%;
            transform: translateY(-50%);
            width: 24px;
            height: 24px;
            border: none;
            border-radius: 6px;
            background: transparent;
            color: var(--text-muted);
            cursor: pointer;
            align-items: center;
            justify-content: center;
            -webkit-tap-highlight-color: transparent;
        }
        .search-wrapper.has-value .search-clear-btn { display: inline-flex; }
        .search-clear-btn:hover { background-color: rgba(128, 128, 128, 0.15); color: var(--text-primary); }

        .toc-wrapper { flex-grow: 1; min-height: 0; overflow-y: auto; -webkit-overflow-scrolling: touch; overscroll-behavior: contain; padding: 16px 12px; }
        .toc-list { list-style: none; }
        .toc-item { margin-bottom: 4px; }
        .toc-item a {
            display: block; padding: 8px 12px; color: var(--text-secondary); text-decoration: none;
            font-size: 13px; border-radius: 6px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
            transition: background-color 0.2s, color 0.2s;
        }
        .toc-item a:hover { background-color: rgba(128, 128, 128, 0.08); color: var(--text-primary); }
        .toc-item.active a { background-color: var(--accent-bg); color: var(--accent); font-weight: 500; }
        .toc-h1 a { font-weight: 600; color: var(--text-primary); }
        .toc-h2 { padding-left: 6px; }
        .toc-h3 { padding-left: 18px; }
        .toc-item .katex { font-size: 1em; color: inherit; }
        .toc-empty { padding: 16px 12px; font-size: 13px; color: var(--text-muted); text-align: center; }
        .toc-empty[hidden] { display: none !important; }

        .sidebar-footer { padding: 16px 24px; border-top: 1px solid var(--border-muted); font-size: 11px; color: var(--text-muted); display: flex; justify-content: space-between; flex-shrink: 0; }

        .main-content { margin-left: 300px; flex-grow: 1; min-width: 0; max-width: 100%; padding: 40px 60px; display: flex; flex-direction: column; align-items: flex-start; }

        .document-header { width: 100%; max-width: 1000px; min-width: 0; border-bottom: 1px solid var(--border-color); padding-bottom: 24px; margin-bottom: 32px; }
        .badge-row { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; }
        .badge { background-color: var(--border-muted); color: var(--text-secondary); border: 1px solid var(--border-color); padding: 4px 10px; border-radius: 4px; font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px; }
        .badge.interactive { background-color: var(--accent-bg); color: var(--accent); border-color: transparent; }
        .doc-title { font-size: 28px; font-weight: 700; color: var(--text-primary); line-height: 1.3; overflow-wrap: break-word; word-wrap: break-word; }

        .chat-document { width: 100%; max-width: 1000px; min-width: 0; }
        .archive-section {
            width: 100%;
            min-width: 0;
            max-width: 100%;
            scroll-margin-top: 16px;
            margin-bottom: 40px;
            background-color: var(--surface-subtle);
            border: 1px solid var(--border-muted);
            border-radius: 12px;
            padding: 24px 32px;
            transition: border-color 0.3s;
        }
        .archive-section:hover { border-color: rgba(138, 180, 248, 0.35); }
        .archive-section:focus { outline: none; }
        .archive-section:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }

        p, li, h1, h2, h3, h4, blockquote, th, td { overflow-wrap: break-word; word-wrap: break-word; }
        .chat-document a { color: var(--accent); text-decoration: underline; text-underline-offset: 2px; overflow-wrap: anywhere; word-break: break-word; }
        .chat-document a:hover { color: var(--accent-hover); }
        .chat-document img { max-width: 100%; height: auto; border-radius: 8px; }

        p { margin-bottom: 16px; color: var(--text-secondary); }
        .archive-section > :last-child { margin-bottom: 0; }
        .chat-document h1 {
            font-size: 22px; font-weight: 700; color: var(--text-primary);
            border-bottom: 1px solid var(--border-color); margin: 12px 0 18px; padding-bottom: 10px;
        }
        h2 { font-size: 20px; font-weight: 600; color: var(--text-primary); margin-bottom: 16px; padding-bottom: 8px; border-bottom: 1px solid var(--border-muted); margin-top: 12px; }
        h3 { font-size: 16px; font-weight: 600; color: var(--accent); margin-top: 24px; margin-bottom: 12px; }
        h4 { font-size: 15px; font-weight: 600; color: var(--h4-color); margin: 18px 0 8px; }
        .archive-section > h1:first-child,
        .archive-section > h2:first-child,
        .archive-section > h3:first-child { margin-top: 0; }

        ul, ol { margin-bottom: 16px; padding-left: 24px; }
        li { margin-bottom: 8px; color: var(--text-secondary); }
        li::marker { color: var(--accent); }
        li ul, li ol { margin-top: 8px; margin-bottom: 4px; }

        blockquote {
            border-left: 3px solid var(--accent);
            background-color: var(--surface-quote);
            padding: 12px 16px;
            border-radius: 0 8px 8px 0;
            margin: 14px 0;
            color: var(--text-secondary);
        }
        blockquote p:last-child { margin-bottom: 0; }

        .table-wrapper {
            width: 100%;
            max-width: 100%;
            overflow-x: auto;
            -webkit-overflow-scrolling: touch;
            margin: 18px 0;
            border-radius: 8px;
            border: 1px solid var(--border-color);
        }
        table {
            border-collapse: collapse;
            width: 100%;
            font-size: 14px;
            line-height: 1.5;
            margin: 18px 0;
        }
        .table-wrapper table { margin: 0; }
        .mobile-cell-label { display: none; user-select: none; }
        thead th {
            background-color: var(--surface-table-head);
            color: var(--text-primary);
            font-weight: 600;
            text-align: left;
        }
        th, td {
            border: 1px solid var(--border-color);
            padding: 10px 14px;
            vertical-align: top;
            color: var(--text-secondary);
        }
        tbody tr:nth-child(even) { background-color: var(--surface-row-alt); }

        code { font-family: var(--font-mono); background-color: var(--bg-inline-code); padding: 2px 6px; border-radius: 4px; font-size: 13px; color: var(--code-inline-color); overflow-wrap: anywhere; word-break: break-word; }

        .math-inline { display: inline; }
        .math-inline .katex { color: var(--math-color); font-size: 1.04em; }
        .math-inline.math-inline-scroll {
            display: inline-block;
            max-width: 100%;
            overflow-x: auto;
            overflow-y: hidden;
            vertical-align: middle;
            -webkit-overflow-scrolling: touch;
        }
        .math-block {
            display: block;
            max-width: 100%;
            text-align: center;
            margin: 16px 0;
            padding: 14px 18px;
            background-color: var(--surface-math-block);
            border: 1px solid var(--border-muted);
            border-radius: 8px;
            overflow-x: auto;
            -webkit-overflow-scrolling: touch;
        }
        .math-block .katex { color: var(--math-block-color); font-size: 1.08em; }
        .math-block .katex-display { margin: 0; }

        hr { border: none; border-top: 1px dashed var(--border-color); margin: 32px 0; width: 100%; }
        strong { color: var(--text-primary); font-weight: 600; }

        .code-block-wrapper { max-width: 100%; background-color: var(--bg-code); border: 1px solid var(--border-color); border-radius: 8px; margin: 16px 0; overflow: hidden; }
        .code-block-header { display: flex; justify-content: space-between; align-items: center; background-color: rgba(128, 128, 128, 0.06); padding: 8px 16px; border-bottom: 1px solid var(--border-color); font-family: var(--font-mono); font-size: 11px; color: var(--text-muted); }
        .copy-btn { background: none; border: none; color: var(--text-muted); cursor: pointer; display: flex; align-items: center; gap: 6px; font-size: 11px; padding: 4px 8px; border-radius: 4px; }
        .copy-btn:hover { background-color: rgba(128, 128, 128, 0.12); color: var(--text-primary); }
        pre { max-width: 100%; padding: 16px; overflow-x: auto; -webkit-overflow-scrolling: touch; font-family: var(--font-mono); font-size: 13px; line-height: 1.5; color: var(--text-primary); }
        pre code { background: none; padding: 0; color: inherit; word-break: normal; overflow-wrap: normal; }

        /* GitHub-style Alert Callouts */
        blockquote.md-alert {
            border-left-width: 4px;
            border-radius: 0 8px 8px 0;
            padding: 12px 16px;
            margin: 16px 0;
        }
        blockquote.md-alert > :last-child { margin-bottom: 0; }
        .md-alert-title {
            display: flex;
            align-items: center;
            gap: 7px;
            font-size: 13px;
            font-weight: 700;
            letter-spacing: 0.25px;
            margin-bottom: 6px !important;
            line-height: 1.3;
        }
        .md-alert-icon { width: 15px; height: 15px; flex-shrink: 0; }
        blockquote.md-alert-note { border-left-color: #8ab4f8; background-color: rgba(138, 180, 248, 0.09); }
        blockquote.md-alert-note .md-alert-title { color: #8ab4f8; }
        blockquote.md-alert-tip { border-left-color: #81c995; background-color: rgba(129, 201, 149, 0.09); }
        blockquote.md-alert-tip .md-alert-title { color: #81c995; }
        blockquote.md-alert-important { border-left-color: #c58af9; background-color: rgba(197, 138, 249, 0.09); }
        blockquote.md-alert-important .md-alert-title { color: #c58af9; }
        blockquote.md-alert-warning { border-left-color: #fdd663; background-color: rgba(253, 214, 99, 0.09); }
        blockquote.md-alert-warning .md-alert-title { color: #fdd663; }
        blockquote.md-alert-caution { border-left-color: #f28b82; background-color: rgba(242, 139, 130, 0.09); }
        blockquote.md-alert-caution .md-alert-title { color: #f28b82; }

        body.theme-light blockquote.md-alert-note { border-left-color: #1a56db; background-color: #eff6ff; }
        body.theme-light blockquote.md-alert-note .md-alert-title { color: #1d4ed8; }
        body.theme-light blockquote.md-alert-tip { border-left-color: #15803d; background-color: #f0fdf4; }
        body.theme-light blockquote.md-alert-tip .md-alert-title { color: #15803d; }
        body.theme-light blockquote.md-alert-important { border-left-color: #7e22ce; background-color: #faf5ff; }
        body.theme-light blockquote.md-alert-important .md-alert-title { color: #7e22ce; }
        body.theme-light blockquote.md-alert-warning { border-left-color: #b45309; background-color: #fffbeb; }
        body.theme-light blockquote.md-alert-warning .md-alert-title { color: #b45309; }
        body.theme-light blockquote.md-alert-caution { border-left-color: #b91c1c; background-color: #fef2f2; }
        body.theme-light blockquote.md-alert-caution .md-alert-title { color: #b91c1c; }

        /* Mermaid Diagrams */
        .mermaid-diagram {
            margin: 16px 0;
            padding: 14px 16px;
            background-color: var(--surface-math-block);
            border: 1px solid var(--border-muted);
            border-radius: 8px;
            text-align: center;
            overflow-x: auto;
            -webkit-overflow-scrolling: touch;
        }
        .mermaid-diagram svg {
            max-width: 100%;
            height: auto;
            display: inline-block;
        }
        .mermaid-error {
            text-align: left;
            font-family: var(--font-mono);
            font-size: 12px;
            color: #f28b82;
            white-space: pre-wrap;
        }
        body.theme-light .mermaid-error { color: #b91c1c; }
    `;

    const ARCHIVE_DRAWER_AND_RESPONSIVE_CSS = `
        .mobile-nav-backdrop {
            display: none;
            position: fixed;
            inset: 0;
            background-color: rgba(0, 0, 0, 0.56);
            backdrop-filter: blur(2px);
            -webkit-backdrop-filter: blur(2px);
            z-index: 190;
            opacity: 0;
            visibility: hidden;
            pointer-events: none;
            touch-action: none;
            transition: none;
        }
        .mobile-nav-backdrop.drawer-animated { transition: opacity 0.24s ease, visibility 0s linear 0.24s; }
        .mobile-nav-backdrop.is-open { opacity: 1; visibility: visible; pointer-events: auto; }
        .mobile-nav-backdrop.drawer-animated.is-open { transition: opacity 0.24s ease, visibility 0s linear 0s; }

        .mobile-nav-toggle {
            display: none;
            position: fixed;
            right: calc(16px + env(safe-area-inset-right, 0px));
            bottom: calc(16px + env(safe-area-inset-bottom, 0px));
            z-index: 150;
            align-items: center;
            gap: 8px;
            min-height: 44px;
            padding: 10px 14px;
            border-radius: 999px;
            border: 1px solid var(--border-color);
            background-color: rgba(30, 31, 32, 0.92);
            backdrop-filter: blur(10px);
            -webkit-backdrop-filter: blur(10px);
            color: var(--text-primary);
            font-family: var(--font-sans);
            font-size: 13px;
            font-weight: 500;
            letter-spacing: 0.2px;
            cursor: pointer;
            box-shadow: 0 6px 20px rgba(0, 0, 0, 0.45);
            touch-action: manipulation;
            user-select: none;
            -webkit-tap-highlight-color: transparent;
            transition: opacity 0.2s ease, transform 0.2s ease, border-color 0.2s ease, background-color 0.2s ease, visibility 0s linear 0s;
        }
        body.theme-light .mobile-nav-toggle {
            background-color: rgba(255, 255, 255, 0.94);
            box-shadow: 0 6px 20px rgba(15, 23, 42, 0.16);
        }
        .mobile-nav-toggle:hover { border-color: var(--accent); }
        .mobile-nav-toggle:active { transform: scale(0.97); }
        .mobile-nav-toggle:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
        .mobile-nav-icon { color: var(--accent); flex-shrink: 0; }
        .mobile-nav-sep { width: 1px; height: 14px; background-color: var(--border-color); flex-shrink: 0; }
        .mobile-nav-search-icon { color: var(--text-secondary); flex-shrink: 0; }
        .mobile-nav-filter-dot {
            display: none;
            width: 7px;
            height: 7px;
            border-radius: 50%;
            background-color: var(--accent);
            box-shadow: 0 0 0 2px rgba(138, 180, 248, 0.28);
            flex-shrink: 0;
        }
        .mobile-nav-toggle.has-filter { border-color: var(--accent); }
        .mobile-nav-toggle.has-filter .mobile-nav-search-icon { color: var(--accent); }
        .mobile-nav-toggle.has-filter .mobile-nav-filter-dot { display: inline-block; }

        .search-empty-state {
            width: 100%;
            max-width: 1000px;
            padding: 28px 20px;
            border: 1px dashed var(--border-color);
            border-radius: 12px;
            background-color: var(--surface-subtle);
            text-align: center;
            color: var(--text-muted);
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 12px;
        }
        .search-empty-state[hidden] { display: none !important; }
        .search-empty-reset {
            background-color: var(--accent-bg);
            color: var(--accent);
            border: 1px solid var(--border-color);
            border-radius: 8px;
            padding: 7px 14px;
            font-size: 13px;
            font-weight: 500;
            cursor: pointer;
        }

        @media screen and (max-width: 900px) {
            html.mobile-nav-open, body.mobile-nav-open { overflow: hidden; }
            body { display: block; }
            .app-container { display: block; width: 100%; }
            .mobile-nav-backdrop { display: block; }
            .mobile-nav-toggle { display: inline-flex; }
            body.mobile-nav-open .mobile-nav-toggle {
                opacity: 0;
                visibility: hidden;
                pointer-events: none;
                transform: translateY(8px);
                transition: opacity 0.16s ease, transform 0.16s ease, visibility 0s linear 0.16s;
            }
            .sidebar {
                display: flex;
                width: min(320px, 86vw);
                max-width: 100vw;
                z-index: 200;
                transform: translateX(-100%);
                visibility: hidden;
                pointer-events: none;
                box-shadow: none;
                overscroll-behavior: contain;
                transition: none;
            }
            .sidebar.drawer-animated { transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1), visibility 0s linear 0.24s, box-shadow 0.24s ease; }
            .sidebar.is-open { transform: translateX(0); visibility: visible; pointer-events: auto; box-shadow: 8px 0 32px rgba(0, 0, 0, 0.45); }
            .sidebar.drawer-animated.is-open { transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1), visibility 0s linear 0s, box-shadow 0.24s ease; }
            .sidebar-header { padding: calc(16px + env(safe-area-inset-top, 0px)) 16px 14px calc(16px + env(safe-area-inset-left, 0px)); }
            .logo-area { margin-bottom: 12px; gap: 10px; }
            .sidebar-close-btn { display: inline-flex; width: 44px; height: 44px; }
            .search-input { font-size: 16px; padding: 10px 44px 10px 36px; }
            .search-clear-btn { width: 36px; height: 36px; right: 4px; }
            .toc-wrapper { padding: 12px 10px calc(12px + env(safe-area-inset-bottom, 0px)) calc(10px + env(safe-area-inset-left, 0px)); }
            .toc-list { padding-left: 0; margin-bottom: 0; }
            .toc-item a { padding: 10px 12px; font-size: 14px; }
            .sidebar-footer { padding: 12px 16px calc(12px + env(safe-area-inset-bottom, 0px)) calc(16px + env(safe-area-inset-left, 0px)); }
            .main-content { margin-left: 0; width: 100%; padding: 20px 18px calc(76px + env(safe-area-inset-bottom, 0px)); }
            .document-header { padding-bottom: 18px; margin-bottom: 24px; }
            .archive-section { padding: 18px 20px; margin-bottom: 24px; }
        }

        @media screen and (max-width: 900px) and (max-height: 450px) {
            .sidebar-header { padding: calc(10px + env(safe-area-inset-top, 0px)) 14px 10px calc(14px + env(safe-area-inset-left, 0px)); }
            .logo-area { margin-bottom: 8px; }
            .sidebar-close-btn { width: 36px; height: 36px; }
            .sidebar-footer { display: none; }
        }

        @media screen and (max-width: 640px) {
            body { font-size: 15px; line-height: 1.65; letter-spacing: 0.1px; }
            .main-content { padding: 14px 10px calc(72px + env(safe-area-inset-bottom, 0px)); }
            .document-header { padding-bottom: 14px; margin-bottom: 18px; }
            .badge-row { gap: 6px; margin-bottom: 10px; }
            .badge { font-size: 10px; padding: 3px 8px; }
            .doc-title { font-size: 22px; line-height: 1.28; }
            .archive-section { padding: 14px 14px; margin-bottom: 16px; border-radius: 10px; }
            .chat-document h1 { font-size: 19px; margin: 6px 0 14px; padding-bottom: 8px; }
            h2 { font-size: 17.5px; margin-top: 8px; margin-bottom: 12px; padding-bottom: 6px; }
            h3 { font-size: 15.5px; margin-top: 18px; margin-bottom: 10px; }
            h4 { font-size: 15px; margin: 14px 0 6px; }
            p { margin-bottom: 12px; }
            ul, ol { padding-left: 20px; margin-bottom: 14px; }
            li { margin-bottom: 7px; }
            blockquote { padding: 10px 12px; margin: 12px 0; }
            hr { margin: 20px 0; }
            .math-block { padding: 10px 12px; margin: 14px 0; }
            .math-block .katex, .math-inline .katex { font-size: 1.02em; }
            .code-block-header { padding: 7px 12px; }
            pre { padding: 12px; font-size: 12.5px; }

            .table-wrapper.has-card-table { border: none; border-radius: 0; overflow: visible; margin: 14px 0; }
            table.responsive-card-table { display: block; width: 100%; border: none; margin: 0; }
            table.responsive-card-table > thead { display: none; }
            table.responsive-card-table > tbody { display: flex; flex-direction: column; gap: 12px; width: 100%; }
            table.responsive-card-table > tbody > tr {
                display: block;
                width: 100%;
                background-color: var(--surface-card);
                border: 1px solid var(--border-color);
                border-radius: 10px;
                overflow: hidden;
            }
            table.responsive-card-table > tbody > tr:nth-child(even) { background-color: var(--surface-card); }
            table.responsive-card-table > tbody > tr > td,
            table.responsive-card-table > tbody > tr > th {
                display: block;
                width: 100%;
                border: none;
                border-bottom: 1px solid var(--border-muted);
                padding: 10px 12px;
                font-size: 14.5px;
                line-height: 1.55;
                text-align: left !important;
                color: var(--text-secondary);
                background-color: transparent;
            }
            table.responsive-card-table > tbody > tr > td:last-child,
            table.responsive-card-table > tbody > tr > th:last-child { border-bottom: none; }
            table.responsive-card-table > tbody > tr > td:first-child,
            table.responsive-card-table > tbody > tr > th:first-child {
                background-color: var(--surface-card-head);
                border-bottom: 1px solid var(--border-color);
                color: var(--text-primary);
            }
            table.responsive-card-table > tbody > tr > td > .mobile-cell-label,
            table.responsive-card-table > tbody > tr > th > .mobile-cell-label {
                display: block;
                font-size: 11px;
                font-weight: 700;
                text-transform: uppercase;
                letter-spacing: 0.55px;
                color: var(--accent);
                margin-bottom: 4px;
                line-height: 1.3;
            }
            table.responsive-card-table > tbody > tr > td:first-child > .mobile-cell-label,
            table.responsive-card-table > tbody > tr > th:first-child > .mobile-cell-label {
                color: var(--text-muted);
                font-size: 10.5px;
                margin-bottom: 2px;
            }
            table.responsive-card-table > tbody > tr > td > .mobile-cell-label .katex,
            table.responsive-card-table > tbody > tr > th > .mobile-cell-label .katex {
                font-size: 1.05em;
                color: inherit;
                text-transform: none;
            }
            table:not(.responsive-card-table) { font-size: 13.5px; }
            table:not(.responsive-card-table) > thead > tr > th,
            table:not(.responsive-card-table) > tbody > tr > th,
            table:not(.responsive-card-table) > tbody > tr > td { padding: 8px 10px; }
        }

        @media screen and (max-width: 380px) {
            .main-content { padding: 10px 8px calc(68px + env(safe-area-inset-bottom, 0px)); }
            .archive-section { padding: 12px 11px; }
            .mobile-nav-toggle {
                right: calc(12px + env(safe-area-inset-right, 0px));
                bottom: calc(12px + env(safe-area-inset-bottom, 0px));
                padding: 9px 12px;
                font-size: 12.5px;
            }
        }

        @media (prefers-reduced-motion: reduce) {
            .sidebar, .mobile-nav-backdrop, .mobile-nav-toggle { transition: none !important; }
        }

        @media print {
            @page { size: A4 portrait; margin: 15mm; }
            html, body { overflow: visible !important; }
            body { display: block !important; background: #ffffff !important; background-image: none !important; color: #1a1a1a !important; font-size: 10.5pt; }
            .sidebar, .mobile-nav-toggle, .mobile-nav-backdrop, .sidebar-close-btn, .search-empty-state { display: none !important; }
            .main-content { margin-left: 0 !important; padding: 0 !important; width: 100% !important; max-width: 100% !important; }
            .document-header { border-bottom: 2px solid #1a1a1a !important; }
            .doc-title { color: #000000 !important; }
            .archive-section { border: none !important; background: none !important; padding: 0 !important; margin-bottom: 28px !important; }
            .chat-document h1, h2, h3, h4 { color: #000000 !important; border-bottom-color: #cccccc !important; page-break-after: avoid; break-after: avoid; }
            .chat-document a { color: #1a56db !important; }
            p, li, td { color: #222222 !important; }
            strong { color: #000000 !important; }
            blockquote { border-left: 3px solid #333333 !important; background-color: #f6f8fa !important; color: #222222 !important; break-inside: avoid; page-break-inside: avoid; }
            .table-wrapper, .table-wrapper.has-card-table { overflow: visible !important; border: none !important; margin: 14px 0 !important; }
            table, table.responsive-card-table { display: table !important; font-size: 9pt !important; width: 100% !important; border-collapse: collapse !important; }
            thead, table.responsive-card-table > thead { display: table-header-group !important; }
            tbody, table.responsive-card-table > tbody { display: table-row-group !important; }
            tr, table.responsive-card-table > tbody > tr { display: table-row !important; border: none !important; border-radius: 0 !important; background: transparent !important; break-inside: avoid; page-break-inside: avoid; }
            thead th { background-color: #f1f1f1 !important; color: #000000 !important; border: 1px solid #bbbbbb !important; }
            th, td,
            table.responsive-card-table > tbody > tr > td,
            table.responsive-card-table > tbody > tr > th,
            table.responsive-card-table > tbody > tr > td:first-child,
            table.responsive-card-table > tbody > tr > th:first-child { display: table-cell !important; width: auto !important; border: 1px solid #bbbbbb !important; background: transparent !important; padding: 7px 10px !important; font-size: 9pt !important; }
            tbody tr:nth-child(even), table.responsive-card-table > tbody > tr:nth-child(even) { background-color: #fafafa !important; }
            .mobile-cell-label, table.responsive-card-table > tbody > tr > td > .mobile-cell-label, table.responsive-card-table > tbody > tr > th > .mobile-cell-label { display: none !important; }
            code { background-color: #f1f1f1 !important; color: #000000 !important; border: 1px solid #cccccc !important; font-size: 9pt; }
            pre { white-space: pre-wrap !important; word-break: break-word !important; overflow-wrap: anywhere !important; overflow: visible !important; color: #1a1a1a !important; }
            pre code { background: transparent !important; color: inherit !important; border: none !important; padding: 0 !important; border-radius: 0 !important; font-size: inherit !important; white-space: pre-wrap !important; word-break: break-word !important; overflow-wrap: anywhere !important; }
            .math-inline.math-inline-scroll { display: inline !important; overflow: visible !important; }
            .math-inline .katex, .math-block .katex { color: #000000 !important; }
            .math-block { background-color: #f8f9fa !important; border: 1px solid #cccccc !important; break-inside: avoid; page-break-inside: avoid; overflow: visible !important; }
            .code-block-wrapper { border: 1px solid #cccccc !important; background-color: #fcfcfc !important; page-break-inside: avoid; break-inside: avoid; }
            .code-block-header { border-bottom: 1px solid #cccccc !important; background-color: #f1f1f1 !important; color: #333333 !important; }
            .copy-btn { display: none !important; }
        }
    `;

    const DESKTOP_PRINT_DARK_CSS = `
        @media print {
            @page { size: A4 portrait; margin: 0 !important; background-color: #131314 !important; }
            html, body {
                background-color: #131314 !important;
                background-image: none !important;
                color: #e3e3e3 !important;
                font-size: 10pt;
                line-height: 1.5;
                margin: 0 !important;
                padding: 0 !important;
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
            }
            .sidebar { display: none !important; }
            .main-content { margin: 0 !important; padding: 20px 28px !important; width: 100% !important; max-width: 100% !important; }
            .document-header { border-bottom: 1px solid #444746 !important; margin-bottom: 16px !important; padding-bottom: 14px !important; width: 100% !important; }
            .chat-document { width: 100% !important; max-width: 100% !important; }
            .doc-title { font-size: 20pt !important; color: #e3e3e3 !important; }
            .archive-section { border: 1px solid #2f3032 !important; background-color: rgba(255, 255, 255, 0.015) !important; padding: 16px 22px !important; margin-bottom: 16px !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
            h1, h2, h3, h4, h2 + p { page-break-after: avoid; break-after: avoid; }
            .chat-document h1 { font-size: 15.5pt !important; color: #e3e3e3 !important; border-bottom: 1px solid #444746 !important; margin: 0 0 12px !important; padding-bottom: 8px !important; }
            h2 { font-size: 14pt !important; color: #e3e3e3 !important; border-bottom: 1px solid #2f3032 !important; margin-bottom: 12px !important; padding-bottom: 6px !important; }
            h3 { font-size: 12pt !important; color: #8ab4f8 !important; margin-top: 14px !important; margin-bottom: 10px !important; }
            h4 { font-size: 10.8pt !important; color: #e8eaed !important; margin: 14px 0 6px !important; }
            p, li { color: #c4c7c5 !important; margin-bottom: 8px; }
            li { margin-bottom: 4px; }
            strong { color: #f1f3f4 !important; }
            blockquote { border-left: 3px solid #8ab4f8 !important; background-color: rgba(138, 180, 248, 0.06) !important; color: #c4c7c5 !important; break-inside: avoid; page-break-inside: avoid; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
            blockquote.md-alert-note { border-left: 4px solid #8ab4f8 !important; background-color: rgba(138, 180, 248, 0.09) !important; }
            blockquote.md-alert-note .md-alert-title { color: #8ab4f8 !important; }
            blockquote.md-alert-tip { border-left: 4px solid #81c995 !important; background-color: rgba(129, 201, 149, 0.09) !important; }
            blockquote.md-alert-tip .md-alert-title { color: #81c995 !important; }
            blockquote.md-alert-important { border-left: 4px solid #c58af9 !important; background-color: rgba(197, 138, 249, 0.09) !important; }
            blockquote.md-alert-important .md-alert-title { color: #c58af9 !important; }
            blockquote.md-alert-warning { border-left: 4px solid #fdd663 !important; background-color: rgba(253, 214, 99, 0.09) !important; }
            blockquote.md-alert-warning .md-alert-title { color: #fdd663 !important; }
            blockquote.md-alert-caution { border-left: 4px solid #f28b82 !important; background-color: rgba(242, 139, 130, 0.09) !important; }
            blockquote.md-alert-caution .md-alert-title { color: #f28b82 !important; }
            .mermaid-diagram { break-inside: avoid !important; page-break-inside: avoid !important; overflow: hidden !important; background-color: rgba(255, 255, 255, 0.025) !important; border: 1px solid #2f3032 !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
            .mermaid-diagram svg { max-width: 100% !important; height: auto !important; }
            .table-wrapper { overflow: visible !important; border: none !important; margin: 14px 0 !important; }
            table { width: 100% !important; font-size: 9pt !important; line-height: 1.45 !important; border-collapse: collapse !important; table-layout: auto !important; word-wrap: break-word !important; margin: 14px 0 !important; }
            .table-wrapper table { margin: 0 !important; }
            thead { display: table-header-group !important; }
            tr { break-inside: avoid !important; page-break-inside: avoid !important; }
            thead th { background-color: #242933 !important; color: #e3e3e3 !important; border: 1px solid #3c4043 !important; padding: 7px 10px !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
            td { border: 1px solid #3c4043 !important; padding: 7px 10px !important; color: #c4c7c5 !important; vertical-align: top !important; }
            tbody tr:nth-child(even) { background-color: rgba(255, 255, 255, 0.02) !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
            code { background-color: #2d2f31 !important; color: #e5c07b !important; border: none !important; font-size: 9pt; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
            pre { color: #e3e3e3 !important; white-space: pre-wrap !important; word-break: break-word !important; overflow-wrap: anywhere !important; overflow: visible !important; }
            pre code { background: transparent !important; color: inherit !important; border: none !important; padding: 0 !important; border-radius: 0 !important; font-size: inherit !important; white-space: pre-wrap !important; word-break: break-word !important; overflow-wrap: anywhere !important; }
            .math-inline .katex { color: #fde293 !important; font-size: 1.02em; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
            .math-block { background-color: rgba(255, 255, 255, 0.025) !important; border: 1px solid #2f3032 !important; break-inside: avoid !important; page-break-inside: avoid !important; overflow: visible !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
            .math-block .katex { color: #f1f3f4 !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
            .badge { background-color: #444746 !important; color: #c4c7c5 !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
            .badge.interactive { background-color: rgba(138, 180, 248, 0.08) !important; color: #8ab4f8 !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
            .code-block-wrapper { border: 1px solid #444746 !important; background-color: #0f0f10 !important; page-break-inside: avoid; break-inside: avoid; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
            .code-block-header { border-bottom: 1px solid #444746 !important; background-color: rgba(255, 255, 255, 0.03) !important; }
            .copy-btn, .mobile-cell-label { display: none !important; }
            .section-divider { border-top: 1px dashed #444746 !important; margin: 14px 0 !important; }
        }
    `;

    const DESKTOP_PRINT_LIGHT_CSS = `
        @media print {
            @page { size: A4 portrait; margin: 14mm 12mm !important; background-color: #ffffff !important; }
            html, body { background-color: #ffffff !important; background-image: none !important; color: #1a1a1a !important; }
            .main-content { padding: 0 !important; }
            .document-header { border-bottom: 2px solid #1a1a1a !important; margin-bottom: 18px !important; padding-bottom: 14px !important; }
            .doc-title { color: #000000 !important; }
            .badge { background-color: #eef1f4 !important; color: #333333 !important; border: 1px solid #d0d7de !important; }
            .badge.interactive { background-color: #e8f0fe !important; color: #1a56db !important; border-color: #c2d7fa !important; }
            .archive-section { border: 1px solid #d8dee4 !important; background-color: #ffffff !important; padding: 18px 22px !important; margin-bottom: 18px !important; }
            .chat-document h1 { color: #000000 !important; border-bottom: 1px solid #d0d7de !important; }
            h2 { color: #111111 !important; border-bottom: 1px solid #d8dee4 !important; }
            h3 { color: #1a56db !important; }
            h4 { color: #1f2328 !important; }
            p, li, td { color: #24292f !important; }
            tbody th { color: #111111 !important; }
            strong { color: #000000 !important; }
            blockquote { border-left: 3px solid #1a56db !important; background-color: #f6f8fa !important; color: #24292f !important; }
            blockquote.md-alert-note { border-left: 4px solid #1a56db !important; background-color: #eff6ff !important; }
            blockquote.md-alert-note .md-alert-title { color: #1d4ed8 !important; }
            blockquote.md-alert-tip { border-left: 4px solid #15803d !important; background-color: #f0fdf4 !important; }
            blockquote.md-alert-tip .md-alert-title { color: #15803d !important; }
            blockquote.md-alert-important { border-left: 4px solid #7e22ce !important; background-color: #faf5ff !important; }
            blockquote.md-alert-important .md-alert-title { color: #7e22ce !important; }
            blockquote.md-alert-warning { border-left: 4px solid #b45309 !important; background-color: #fffbeb !important; }
            blockquote.md-alert-warning .md-alert-title { color: #b45309 !important; }
            blockquote.md-alert-caution { border-left: 4px solid #b91c1c !important; background-color: #fef2f2 !important; }
            blockquote.md-alert-caution .md-alert-title { color: #b91c1c !important; }
            .mermaid-diagram { background-color: #f8fafc !important; border: 1px solid #d0d7de !important; }
            thead th { background-color: #f0f4f9 !important; color: #111111 !important; border-color: #c8d1da !important; }
            th, td { border-color: #d0d7de !important; }
            tbody tr:nth-child(even) { background-color: #f8fafc !important; }
            code { background-color: #f3f4f6 !important; color: #1f2328 !important; border: 1px solid #d0d7de !important; }
            pre { color: #1f2328 !important; }
            pre code { background: transparent !important; color: inherit !important; border: none !important; padding: 0 !important; border-radius: 0 !important; font-size: inherit !important; }
            .math-inline .katex, .math-block .katex { color: #000000 !important; }
            .math-block { background-color: #f8fafc !important; border: 1px solid #d0d7de !important; }
            .code-block-wrapper { border: 1px solid #d0d7de !important; background-color: #f6f8fa !important; }
            .code-block-header { border-bottom: 1px solid #d0d7de !important; background-color: #eef1f4 !important; color: #333333 !important; }
            .chat-document a { color: #1a56db !important; }
            .section-divider { border-top: 1px dashed #c8d1da !important; }
        }
    `;

    const MOBILE_PRINT_CSS = `
        body.mobile-pdf {
            display: block;
            width: 3.65in;
            max-width: 3.65in;
            font-size: 11.5pt;
            line-height: 1.55;
            letter-spacing: 0.1px;
            overflow-wrap: break-word;
            word-wrap: break-word;
        }
        body.mobile-pdf .app-container { display: block; width: 100%; }
        body.mobile-pdf .sidebar { display: none; }
        body.mobile-pdf .main-content { margin-left: 0; padding: 0; width: 100%; max-width: 100%; }
        body.mobile-pdf .document-header { margin-bottom: 12px; padding-bottom: 10px; }
        body.mobile-pdf .doc-title { font-size: 16.5pt; line-height: 1.25; }
        body.mobile-pdf .archive-section { padding: 12px 12px; margin-bottom: 12px; border-radius: 10px; }
        body.mobile-pdf .chat-document h1 { font-size: 14.5pt; margin: 0 0 10px; padding-bottom: 6px; line-height: 1.3; }
        body.mobile-pdf h2 { font-size: 13.5pt; margin: 0 0 10px; padding-bottom: 6px; line-height: 1.3; }
        body.mobile-pdf h3 { font-size: 12pt; margin: 10px 0 8px; line-height: 1.35; }
        body.mobile-pdf h4 { font-size: 11.5pt; margin: 12px 0 6px; line-height: 1.35; }
        body.mobile-pdf p, body.mobile-pdf li { font-size: 11.5pt; line-height: 1.55; margin-bottom: 8px; }
        body.mobile-pdf li { margin-bottom: 6px; }
        body.mobile-pdf ul, body.mobile-pdf ol { padding-left: 18px; margin-bottom: 10px; }
        body.mobile-pdf blockquote { padding: 9px 11px; margin: 10px 0; font-size: 11pt; }
        body.mobile-pdf .math-inline .katex { font-size: 1.03em; }
        body.mobile-pdf .math-block { padding: 10px 10px; margin: 12px 0; max-width: 100%; overflow: hidden; }
        body.mobile-pdf .math-block .katex { font-size: 1.05em; }
        body.mobile-pdf .table-wrapper.has-card-table { margin: 12px 0; border: none; overflow: visible; }
        body.mobile-pdf table.responsive-card-table { display: block; width: 100%; margin: 0; border: none; font-size: 11pt; }
        body.mobile-pdf table.responsive-card-table > thead { display: none; }
        body.mobile-pdf table.responsive-card-table > tbody { display: block; width: 100%; }
        body.mobile-pdf table.responsive-card-table > tbody > tr {
            display: block; width: 100%; margin-bottom: 10px; border: 1px solid #3c4043; border-radius: 8px; overflow: hidden;
        }
        body.mobile-pdf table.responsive-card-table > tbody > tr > td,
        body.mobile-pdf table.responsive-card-table > tbody > tr > th {
            display: block; width: 100%; border: none; border-bottom: 1px solid #2f3032; padding: 8px 10px;
            font-size: 11pt; line-height: 1.5; text-align: left; overflow-wrap: break-word; word-wrap: break-word;
        }
        body.mobile-pdf table.responsive-card-table > tbody > tr > td > .mobile-cell-label,
        body.mobile-pdf table.responsive-card-table > tbody > tr > th > .mobile-cell-label {
            display: block; font-size: 8.5pt; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 3px; line-height: 1.3;
        }
        body.mobile-pdf table.responsive-card-table > tbody > tr > td:first-child > .mobile-cell-label,
        body.mobile-pdf table.responsive-card-table > tbody > tr > th:first-child > .mobile-cell-label {
            font-size: 8pt; margin-bottom: 2px;
        }
        body.mobile-pdf table:not(.responsive-card-table) {
            width: 100%; table-layout: fixed; font-size: 9.5pt; line-height: 1.4; word-break: break-word; overflow-wrap: anywhere;
        }

        @media print {
            @page { size: 4in 7.5in; margin: 0.25in 0.175in !important; background-color: #131314 !important; }
            html, body { display: block !important; width: 100% !important; max-width: 100% !important; font-size: 11.5pt !important; line-height: 1.55 !important; letter-spacing: 0.1px !important; overflow-wrap: break-word !important; word-wrap: break-word !important; }
            .app-container { display: block !important; width: 100% !important; }
            .main-content { margin: 0 !important; padding: 0 !important; width: 100% !important; max-width: 100% !important; }
            .document-header { margin-bottom: 12px !important; padding-bottom: 10px !important; }
            .badge-row { flex-wrap: wrap !important; gap: 6px !important; margin-bottom: 8px !important; }
            .badge { font-size: 8pt !important; padding: 3px 7px !important; }
            .doc-title { font-size: 16.5pt !important; line-height: 1.25 !important; overflow-wrap: break-word !important; }
            .archive-section { padding: 12px 12px !important; margin-bottom: 12px !important; border-radius: 10px !important; }
            h1, h2, h3, h4 { break-inside: avoid !important; page-break-inside: avoid !important; break-after: avoid !important; page-break-after: avoid !important; }
            p.mobile-lead-subtitle { break-inside: avoid !important; page-break-inside: avoid !important; break-after: avoid !important; page-break-after: avoid !important; }
            .chat-document h1 { font-size: 14.5pt !important; margin: 0 0 10px !important; padding-bottom: 6px !important; line-height: 1.3 !important; }
            h2 { font-size: 13.5pt !important; margin: 0 0 10px !important; padding-bottom: 6px !important; line-height: 1.3 !important; }
            h3 { font-size: 12pt !important; margin: 10px 0 8px !important; line-height: 1.35 !important; }
            h4 { font-size: 11.5pt !important; margin: 12px 0 6px !important; line-height: 1.35 !important; }
            p, li { font-size: 11.5pt !important; line-height: 1.55 !important; margin-bottom: 8px !important; orphans: 2; widows: 2; }
            li { margin-bottom: 6px !important; }
            ul, ol { padding-left: 18px !important; margin-bottom: 10px !important; }
            blockquote { padding: 9px 11px !important; margin: 10px 0 !important; font-size: 11pt !important; }
            code { font-size: 10pt !important; padding: 1.5px 5px !important; overflow-wrap: anywhere !important; word-break: break-word !important; }
            .code-block-wrapper { margin: 10px 0 !important; break-inside: auto !important; page-break-inside: auto !important; }
            .code-block-header { padding: 6px 10px !important; font-size: 8.5pt !important; break-after: avoid !important; page-break-after: avoid !important; }
            pre { padding: 10px 11px !important; font-size: 9.5pt !important; line-height: 1.45 !important; white-space: pre-wrap !important; word-break: break-word !important; overflow-wrap: anywhere !important; overflow: visible !important; }
            pre code { background: transparent !important; color: inherit !important; border: none !important; padding: 0 !important; border-radius: 0 !important; font-size: inherit !important; white-space: pre-wrap !important; word-break: break-word !important; overflow-wrap: anywhere !important; }
            .math-inline .katex { font-size: 1.03em; }
            .math-block { padding: 10px 10px !important; margin: 12px 0 !important; max-width: 100% !important; overflow: hidden !important; }
            .math-block .katex { font-size: 1.05em; }
            .section-divider { margin: 12px 0 !important; }
            .table-wrapper.has-card-table { margin: 12px 0 !important; border: none !important; overflow: visible !important; }
            table.responsive-card-table { display: block !important; width: 100% !important; margin: 0 !important; border: none !important; font-size: 11pt !important; }
            table.responsive-card-table > thead { display: none !important; }
            table.responsive-card-table > tbody { display: block !important; width: 100% !important; }
            table.responsive-card-table > tbody > tr {
                display: block !important; width: 100% !important; margin-bottom: 10px !important;
                border: 1px solid #3c4043 !important; border-radius: 8px !important;
                background-color: rgba(255, 255, 255, 0.025) !important; overflow: hidden !important;
                break-inside: avoid !important; page-break-inside: avoid !important;
                -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important;
            }
            table.responsive-card-table > tbody > tr.allow-card-split { break-inside: auto !important; page-break-inside: auto !important; }
            table.responsive-card-table > tbody > tr:last-child { margin-bottom: 0 !important; }
            table.responsive-card-table > tbody > tr:nth-child(even) { background-color: rgba(255, 255, 255, 0.025) !important; }
            table.responsive-card-table > tbody > tr > td,
            table.responsive-card-table > tbody > tr > th {
                display: block !important; width: 100% !important; border: none !important;
                border-bottom: 1px solid #2f3032 !important; padding: 8px 10px !important;
                font-size: 11pt !important; line-height: 1.5 !important; text-align: left !important;
                color: #c4c7c5 !important; background-color: transparent !important;
                overflow-wrap: break-word !important; word-wrap: break-word !important;
            }
            table.responsive-card-table > tbody > tr > td:last-child,
            table.responsive-card-table > tbody > tr > th:last-child { border-bottom: none !important; }
            table.responsive-card-table > tbody > tr > td:first-child,
            table.responsive-card-table > tbody > tr > th:first-child {
                background-color: #242933 !important; border-bottom: 1px solid #3c4043 !important; color: #e3e3e3 !important;
                -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important;
            }
            table.responsive-card-table > tbody > tr > td > .mobile-cell-label,
            table.responsive-card-table > tbody > tr > th > .mobile-cell-label {
                display: block !important; font-size: 8.5pt !important; font-weight: 700 !important;
                text-transform: uppercase !important; letter-spacing: 0.5px !important; color: #8ab4f8 !important;
                margin-bottom: 3px !important; line-height: 1.3 !important;
            }
            table.responsive-card-table > tbody > tr > td:first-child > .mobile-cell-label,
            table.responsive-card-table > tbody > tr > th:first-child > .mobile-cell-label {
                color: #9aa0a6 !important; font-size: 8pt !important; margin-bottom: 2px !important;
            }
            table.responsive-card-table > tbody > tr > td > .mobile-cell-label .katex,
            table.responsive-card-table > tbody > tr > th > .mobile-cell-label .katex {
                font-size: 1.05em !important; color: inherit !important; text-transform: none !important;
            }
            table:not(.responsive-card-table) {
                width: 100% !important; table-layout: fixed !important; font-size: 9.5pt !important;
                line-height: 1.4 !important; word-break: break-word !important; overflow-wrap: anywhere !important;
            }
            table:not(.responsive-card-table) > thead > tr > th,
            table:not(.responsive-card-table) > tbody > tr > th,
            table:not(.responsive-card-table) > tbody > tr > td { padding: 6px 7px !important; }
        }
    `;

    const MOBILE_PRINT_LIGHT_CSS = `
        @media print {
            @page { size: 4in 7.5in; margin: 0.25in 0.175in !important; background-color: #ffffff !important; }
            pre { color: #1f2328 !important; }
            pre code { background: transparent !important; color: inherit !important; border: none !important; padding: 0 !important; border-radius: 0 !important; font-size: inherit !important; }
            table.responsive-card-table > tbody > tr { border-color: #d0d7de !important; background-color: #ffffff !important; }
            table.responsive-card-table > tbody > tr:nth-child(even) { background-color: #ffffff !important; }
            table.responsive-card-table > tbody > tr > td,
            table.responsive-card-table > tbody > tr > th { border-bottom-color: #e5e9ef !important; color: #24292f !important; }
            table.responsive-card-table > tbody > tr > td:first-child,
            table.responsive-card-table > tbody > tr > th:first-child { background-color: #eef4fc !important; border-bottom-color: #d0d7de !important; color: #111111 !important; }
            table.responsive-card-table > tbody > tr > td > .mobile-cell-label,
            table.responsive-card-table > tbody > tr > th > .mobile-cell-label { color: #1a56db !important; }
            table.responsive-card-table > tbody > tr > td:first-child > .mobile-cell-label,
            table.responsive-card-table > tbody > tr > th:first-child > .mobile-cell-label { color: #57606a !important; }
        }
    `;

    // Shared runtime JS helpers embedded in generated HTML/Print documents
    const SHARED_RUNTIME_JS = `
        function prepareTables(root) {
            const scope = root || document;
            scope.querySelectorAll(".chat-document table").forEach((table) => {
                let wrapper = table.parentElement;
                if (!wrapper || !wrapper.classList.contains("table-wrapper")) {
                    wrapper = document.createElement("div");
                    wrapper.className = "table-wrapper";
                    table.parentNode.insertBefore(wrapper, table);
                    wrapper.appendChild(table);
                }
                const headerRows = table.querySelectorAll(":scope > thead > tr");
                if (headerRows.length !== 1) return;
                if (table.querySelector(":scope > tfoot")) return;
                const headerRow = headerRows[0];
                const bodyRows = table.querySelectorAll(":scope > tbody > tr");
                if (bodyRows.length === 0) return;
                const headerCells = Array.from(headerRow.querySelectorAll(":scope > th, :scope > td"));
                if (headerCells.length < 2) return;
                const hasMergedCell = (cells) => cells.some((c) => {
                    const cs = parseInt(c.getAttribute("colspan") || "1", 10);
                    const rs = parseInt(c.getAttribute("rowspan") || "1", 10);
                    return cs > 1 || rs > 1;
                });
                if (hasMergedCell(headerCells)) return;
                const hasAnyHeaderText = headerCells.some((cell) => cell.textContent.trim().length > 0);
                if (!hasAnyHeaderText) return;
                const allRowsMatch = Array.from(bodyRows).every((row) => {
                    const cells = Array.from(row.querySelectorAll(":scope > td, :scope > th"));
                    return cells.length === headerCells.length && !hasMergedCell(cells);
                });
                if (!allRowsMatch) return;
                const headersMeta = headerCells.map((cell) => ({
                    hasText: cell.textContent.trim().length > 0,
                    html: cell.innerHTML.trim()
                }));
                table.classList.add("responsive-card-table");
                wrapper.classList.add("has-card-table");
                bodyRows.forEach((row) => {
                    const cells = row.querySelectorAll(":scope > td, :scope > th");
                    cells.forEach((cell, idx) => {
                        if (cell.querySelector(":scope > .mobile-cell-label")) return;
                        const meta = headersMeta[idx];
                        if (!meta || !meta.hasText || !meta.html) return;
                        const label = document.createElement("span");
                        label.className = "mobile-cell-label";
                        label.setAttribute("aria-hidden", "true");
                        label.innerHTML = meta.html;
                        label.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));
                        cell.insertBefore(label, cell.firstChild);
                    });
                });
            });
        }

        function renderAllMath(root) {
            if (typeof katex === "undefined") return;
            const scope = root || document;
            scope.querySelectorAll(".math-inline, .math-block").forEach((el) => {
                if (el.dataset.rendered === "1") return;
                const tex = el.textContent;
                katex.render(tex, el, {
                    displayMode: el.classList.contains("math-block"),
                    throwOnError: false,
                    strict: false,
                    maxSize: 20,
                    maxExpand: 500
                });
                el.dataset.rendered = "1";
            });
        }

        function decorateCodeBlocks(root) {
            const scope = root || document;
            scope.querySelectorAll("pre").forEach((pre) => {
                if (pre.parentElement && pre.parentElement.classList.contains("code-block-wrapper")) return;
                const code = pre.querySelector("code");
                if (!code) return;
                const wrapper = document.createElement("div");
                wrapper.className = "code-block-wrapper";
                pre.parentNode.insertBefore(wrapper, pre);
                const header = document.createElement("div");
                header.className = "code-block-header";
                let lang = "TEXT";
                code.classList.forEach((cls) => {
                    if (cls.startsWith("language-")) {
                        lang = cls.replace("language-", "").toUpperCase();
                    }
                });
                const langTag = document.createElement("span");
                langTag.textContent = lang;
                const copyBtn = document.createElement("button");
                copyBtn.className = "copy-btn";
                copyBtn.type = "button";
                copyBtn.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg><span>Copy</span>';
                copyBtn.addEventListener("click", () => {
                    if (!navigator.clipboard) return;
                    navigator.clipboard.writeText(code.textContent).then(() => {
                        copyBtn.querySelector("span").textContent = "Copied!";
                        setTimeout(() => { copyBtn.querySelector("span").textContent = "Copy"; }, 2000);
                    });
                });
                header.appendChild(langTag);
                header.appendChild(copyBtn);
                wrapper.appendChild(header);
                wrapper.appendChild(pre);
            });
        }

        const ALERT_ICON_SVGS = {
            note: '<svg class="md-alert-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>',
            tip: '<svg class="md-alert-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18h6"></path><path d="M10 22h4"></path><path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"></path></svg>',
            important: '<svg class="md-alert-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path><line x1="12" y1="7" x2="12" y2="11"></line><line x1="12" y1="14" x2="12.01" y2="14"></line></svg>',
            warning: '<svg class="md-alert-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>',
            caution: '<svg class="md-alert-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="7.86 2 16.14 2 22 7.86 22 16.14 16.14 22 7.86 22 2 16.14 2 7.86 7.86 2"></polygon><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>'
        };

        function decorateAlerts(root) {
            const scope = root || document;
            scope.querySelectorAll("blockquote.md-alert").forEach((bq) => {
                const type = (bq.getAttribute("data-alert") || "").toLowerCase();
                const titleEl = bq.querySelector(":scope > .md-alert-title");
                if (!titleEl || titleEl.querySelector(".md-alert-icon")) return;
                const svg = ALERT_ICON_SVGS[type];
                if (!svg) return;
                titleEl.insertAdjacentHTML("afterbegin", svg);
            });
        }

        function loadMermaidOnce() {
            if (window.mermaid) return Promise.resolve(window.mermaid);
            if (window.__mermaidPromise) return window.__mermaidPromise;
            window.__mermaidPromise = new Promise((resolve, reject) => {
                const s = document.createElement("script");
                s.src = "${MERMAID_CDN_JS}";
                s.integrity = "${MERMAID_CDN_JS_SRI}";
                s.crossOrigin = "anonymous";
                s.onload = () => (window.mermaid ? resolve(window.mermaid) : reject(new Error("Mermaid unavailable")));
                s.onerror = () => reject(new Error("Failed to load Mermaid"));
                document.head.appendChild(s);
            });
            return window.__mermaidPromise;
        }

        let mermaidRenderSeq = 0;
        async function renderMermaidDiagrams(root) {
            const scope = root || document;
            const boxes = Array.from(scope.querySelectorAll(".mermaid-diagram"));
            if (boxes.length === 0) return;

            const isLight = document.body.classList.contains("theme-light");
            let mermaidLib;
            try {
                mermaidLib = await loadMermaidOnce();
            } catch (_) {
                boxes.forEach((box) => {
                    const src = box.dataset.mermaidSrc || box.textContent || "";
                    box.dataset.mermaidSrc = src;
                    const pre = document.createElement("pre");
                    pre.className = "mermaid-error";
                    pre.textContent = "Mermaid diagram (offline/blocked):\\n" + src;
                    box.innerHTML = "";
                    box.appendChild(pre);
                });
                return;
            }

            mermaidLib.initialize({
                startOnLoad: false,
                securityLevel: "strict",
                theme: isLight ? "default" : "dark",
                fontFamily: "inherit"
            });

            for (const box of boxes) {
                const src = box.dataset.mermaidSrc || box.textContent.trim();
                box.dataset.mermaidSrc = src;
                if (!src) continue;
                mermaidRenderSeq += 1;
                const renderId = "mmd-svg-" + mermaidRenderSeq;
                try {
                    const out = await mermaidLib.render(renderId, src);
                    box.innerHTML = out && out.svg ? out.svg : "";
                    box.dataset.renderedTheme = isLight ? "light" : "dark";
                } catch (err) {
                    const pre = document.createElement("pre");
                    pre.className = "mermaid-error";
                    pre.textContent = "Mermaid syntax error:\\n" + src;
                    box.innerHTML = "";
                    box.appendChild(pre);
                }
            }
        }
    `;

    function buildArchiveDocument(options = {}) {
        const {
            title = "MathMD Study Notes",
            bodyHtml = "",
            theme = "dark",
            assetMode = "cdn",
            baseHref = ""
        } = options;

        const isLocal = assetMode === "local";
        const katexCssTag = isLocal
            ? `<link rel="stylesheet" href="vendor/katex/katex.min.css">`
            : `<link rel="stylesheet" href="${escapeAttr(KATEX_CDN_CSS)}" integrity="${KATEX_CDN_CSS_SRI}" crossorigin="anonymous">`;
        const katexJsTag = isLocal
            ? `<script src="vendor/katex/katex.min.js"><\/script>`
            : `<script src="${escapeAttr(KATEX_CDN_JS)}" integrity="${KATEX_CDN_JS_SRI}" crossorigin="anonymous"><\/script>`;
        const baseTag = isLocal && baseHref ? `<base href="${escapeAttr(baseHref)}">\n    ` : "";
        const baseOrigin = isLocal && baseHref ? getOriginFromHref(baseHref) : "";
        const needsDevanagari = hasDevanagari(title + " " + bodyHtml);
        const fontTag = needsDevanagari
            ? `<link rel="stylesheet" href="${DEVANAGARI_FONT_CSS}">\n    `
            : "";
        const cspContent = isLocal
            ? (baseOrigin
                ? `default-src 'none'; style-src 'unsafe-inline' ${baseOrigin} https://fonts.googleapis.com; font-src ${baseOrigin} https://fonts.gstatic.com data:; script-src 'unsafe-inline' ${baseOrigin} https://cdn.jsdelivr.net; img-src https: http: data:; object-src 'none'; base-uri ${baseOrigin}; form-action 'none';`
                : `default-src 'none'; style-src 'unsafe-inline' 'self' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; script-src 'unsafe-inline' 'self' https://cdn.jsdelivr.net; img-src https: http: data:; object-src 'none'; form-action 'none';`)
            : `default-src 'none'; style-src 'unsafe-inline' https://cdn.jsdelivr.net https://fonts.googleapis.com; font-src https://cdn.jsdelivr.net https://fonts.gstatic.com data:; script-src 'unsafe-inline' https://cdn.jsdelivr.net; img-src https: http: data:; object-src 'none'; base-uri 'none'; form-action 'none';`;
        const bodyClass = theme === "light" ? "theme-light" : "";
        const badgeScope = isLocal ? "Live Preview" : "Standalone HTML";

        const liveUpdateScript = isLocal ? `
            window.addEventListener("message", (event) => {
                const payload = event.data;
                if (!payload || payload.type !== "mathmd:update") return;
                if (typeof payload.title === "string") {
                    document.title = payload.title;
                    const docTitleEl = document.getElementById("doc-title");
                    if (docTitleEl) docTitleEl.textContent = payload.title;
                }
                let themeChanged = false;
                if (payload.theme === "light" || payload.theme === "dark") {
                    const wantLight = payload.theme === "light";
                    themeChanged = document.body.classList.contains("theme-light") !== wantLight;
                    document.body.classList.toggle("theme-light", wantLight);
                }
                if (typeof payload.bodyHtml === "string") {
                    const prevScroll = window.scrollY;
                    documentRoot.innerHTML = payload.bodyHtml;
                    rebuildDocument({ preserveSearch: true });
                    window.scrollTo(0, prevScroll);
                } else if (themeChanged) {
                    renderMermaidDiagrams(document);
                }
            });
            if (window.parent && window.parent !== window) {
                window.parent.postMessage({ type: "mathmd:ready" }, "*");
            }
        ` : "";

        return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="Content-Security-Policy" content="${escapeAttr(cspContent)}">
    ${baseTag}<title>${escapeHtmlText(title)}</title>
    ${fontTag}${katexCssTag}
    <style>${BASE_SHARED_CSS}${ARCHIVE_DRAWER_AND_RESPONSIVE_CSS}</style>
</head>
<body class="${bodyClass}">
    <div class="app-container">
        <div class="mobile-nav-backdrop" id="mobile-nav-backdrop" aria-hidden="true"></div>

        <aside class="sidebar" id="sidebar" aria-label="Contents and search">
            <div class="sidebar-header">
                <div class="logo-area">
                    <svg class="logo-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                        <polygon points="12 2 2 7 12 12 22 7 12 2"></polygon>
                        <polyline points="2 17 12 22 22 17"></polyline>
                        <polyline points="2 12 12 17 22 12"></polyline>
                    </svg>
                    <span class="logo-title">MathMD Archive</span>
                    <button type="button" class="sidebar-close-btn" id="mobile-nav-close" aria-label="Close contents and search">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                            <line x1="18" y1="6" x2="6" y2="18"></line>
                            <line x1="6" y1="6" x2="18" y2="18"></line>
                        </svg>
                    </button>
                </div>
                <div class="search-wrapper" id="search-wrapper">
                    <svg class="search-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                        <circle cx="11" cy="11" r="8"></circle>
                        <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                    </svg>
                    <input type="text" class="search-input" id="search-input" placeholder="Search sections..." aria-label="Search sections" enterkeyhint="search" autocomplete="off">
                    <button type="button" class="search-clear-btn" id="search-clear-btn" aria-label="Clear search">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                            <line x1="18" y1="6" x2="6" y2="18"></line>
                            <line x1="6" y1="6" x2="18" y2="18"></line>
                        </svg>
                    </button>
                </div>
            </div>
            <nav class="toc-wrapper" id="toc-wrapper" aria-label="Table of contents">
                <ul class="toc-list" id="toc-list"></ul>
                <div class="toc-empty" id="toc-empty" hidden></div>
            </nav>
            <div class="sidebar-footer">
                <span>Status: ${badgeScope}</span>
                <span>MathMD Studio</span>
            </div>
        </aside>

        <button type="button" class="mobile-nav-toggle" id="mobile-nav-toggle" aria-controls="sidebar" aria-expanded="false" aria-label="Open contents and search">
            <svg class="mobile-nav-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <line x1="4" y1="6" x2="20" y2="6"></line>
                <line x1="4" y1="12" x2="14" y2="12"></line>
                <line x1="4" y1="18" x2="18" y2="18"></line>
            </svg>
            <span class="mobile-nav-label">Contents</span>
            <span class="mobile-nav-sep" aria-hidden="true"></span>
            <svg class="mobile-nav-search-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <circle cx="11" cy="11" r="8"></circle>
                <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
            <span class="mobile-nav-filter-dot" aria-hidden="true"></span>
        </button>

        <main class="main-content" id="main-content">
            <header class="document-header">
                <div class="badge-row">
                    <div class="badge interactive">MathMD Archive</div>
                    <div class="badge">${badgeScope}</div>
                </div>
                <h1 class="doc-title" id="doc-title">${escapeHtmlText(title)}</h1>
            </header>

            <article class="chat-document" id="document-root">
                ${bodyHtml}
            </article>
            <div class="search-empty-state" id="search-empty-state" hidden>
                <span>No sections match your search.</span>
                <button type="button" class="search-empty-reset" id="search-empty-reset">Clear search</button>
            </div>
        </main>
    </div>

    ${katexJsTag}
    <script>
        ${SHARED_RUNTIME_JS}

        document.addEventListener("DOMContentLoaded", () => {
            const sidebar = document.getElementById("sidebar");
            const tocWrapper = document.getElementById("toc-wrapper");
            const tocList = document.getElementById("toc-list");
            const tocEmpty = document.getElementById("toc-empty");
            const searchWrapper = document.getElementById("search-wrapper");
            const searchInput = document.getElementById("search-input");
            const searchClearBtn = document.getElementById("search-clear-btn");
            const searchEmptyState = document.getElementById("search-empty-state");
            const searchEmptyResetBtn = document.getElementById("search-empty-reset");
            const mobileNavToggle = document.getElementById("mobile-nav-toggle");
            const mobileNavClose = document.getElementById("mobile-nav-close");
            const mobileNavBackdrop = document.getElementById("mobile-nav-backdrop");
            const mainContent = document.getElementById("main-content");
            const documentRoot = document.getElementById("document-root");
            const mobileMql = window.matchMedia("(max-width: 900px)");
            const reducedMotionMql = window.matchMedia("(prefers-reduced-motion: reduce)");

            let sections = [];
            const tocItemBySectionId = new Map();
            let activeObserver = null;
            let drawerOpen = false;
            let suppressObserver = false;
            let scrollLockTimer = null;
            const isMobileViewport = () => mobileMql.matches;

            const setElementInteractivity = (el, accessible) => {
                if (!el) return;
                if (!accessible && el.contains(document.activeElement) && typeof document.activeElement.blur === "function") {
                    document.activeElement.blur();
                }
                if (accessible) {
                    el.removeAttribute("aria-hidden");
                    if ("inert" in el) el.inert = false;
                } else {
                    el.setAttribute("aria-hidden", "true");
                    if ("inert" in el) el.inert = true;
                }
            };

            const setSidebarInteractivity = (accessible) => setElementInteractivity(sidebar, accessible);
            const setBackgroundInteractivity = (accessible) => {
                setElementInteractivity(mainContent, accessible);
                setElementInteractivity(mobileNavToggle, accessible);
            };

            const getSidebarFocusableElements = () => {
                return Array.from(
                    sidebar.querySelectorAll('button:not([disabled]), input:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])')
                ).filter((el) => {
                    if (el.closest("[hidden]")) return false;
                    const style = window.getComputedStyle(el);
                    if (style.display === "none" || style.visibility === "hidden") return false;
                    return el.getClientRects().length > 0;
                });
            };

            const releaseObserverLock = () => {
                suppressObserver = false;
                if (scrollLockTimer) {
                    clearTimeout(scrollLockTimer);
                    scrollLockTimer = null;
                }
            };

            const lockObserverForProgrammaticScroll = () => {
                suppressObserver = true;
                if (scrollLockTimer) clearTimeout(scrollLockTimer);
                scrollLockTimer = setTimeout(releaseObserverLock, 350);
            };

            window.addEventListener("scroll", () => {
                if (!suppressObserver) return;
                if (scrollLockTimer) clearTimeout(scrollLockTimer);
                scrollLockTimer = setTimeout(releaseObserverLock, 250);
            }, { passive: true });
            window.addEventListener("wheel", releaseObserverLock, { passive: true });
            window.addEventListener("touchstart", releaseObserverLock, { passive: true });
            window.addEventListener("pointerdown", releaseObserverLock, { passive: true });

            const scrollActiveTocIntoView = () => {
                const activeItem = tocList.querySelector(".toc-item.active");
                if (!activeItem || activeItem.style.display === "none") return;
                const wrapperRect = tocWrapper.getBoundingClientRect();
                const itemRect = activeItem.getBoundingClientRect();
                if (wrapperRect.height <= 0 || itemRect.height <= 0) return;
                if (itemRect.top < wrapperRect.top || itemRect.bottom > wrapperRect.bottom) {
                    const itemTopInWrapper = (itemRect.top - wrapperRect.top) + tocWrapper.scrollTop;
                    tocWrapper.scrollTop = Math.max(0, itemTopInWrapper - (tocWrapper.clientHeight - itemRect.height) / 2);
                }
            };

            const openDrawer = () => {
                if (!isMobileViewport() || drawerOpen) return;
                drawerOpen = true;
                sidebar.classList.add("drawer-animated", "is-open");
                sidebar.setAttribute("role", "dialog");
                sidebar.setAttribute("aria-modal", "true");
                mobileNavBackdrop.classList.add("drawer-animated", "is-open");
                document.documentElement.classList.add("mobile-nav-open");
                document.body.classList.add("mobile-nav-open");
                mobileNavToggle.setAttribute("aria-expanded", "true");
                setSidebarInteractivity(true);
                scrollActiveTocIntoView();
                if (mobileNavClose) mobileNavClose.focus({ preventScroll: true });
                setBackgroundInteractivity(false);
            };

            const closeDrawer = (options = {}) => {
                const { restoreFocus = true, animate = true } = options;
                const wasOpen = drawerOpen;
                drawerOpen = false;
                if (!animate) {
                    sidebar.classList.remove("drawer-animated");
                    mobileNavBackdrop.classList.remove("drawer-animated");
                }
                sidebar.classList.remove("is-open");
                sidebar.removeAttribute("role");
                sidebar.removeAttribute("aria-modal");
                mobileNavBackdrop.classList.remove("is-open");
                document.documentElement.classList.remove("mobile-nav-open");
                document.body.classList.remove("mobile-nav-open");
                mobileNavToggle.setAttribute("aria-expanded", "false");
                setBackgroundInteractivity(true);
                if (isMobileViewport()) {
                    setSidebarInteractivity(false);
                    if (wasOpen && restoreFocus && mobileNavToggle) mobileNavToggle.focus({ preventScroll: true });
                } else {
                    setSidebarInteractivity(true);
                }
            };

            const syncDrawerForViewport = () => {
                if (isMobileViewport()) {
                    if (!drawerOpen) {
                        sidebar.classList.remove("drawer-animated");
                        mobileNavBackdrop.classList.remove("drawer-animated");
                        setSidebarInteractivity(false);
                        setBackgroundInteractivity(true);
                    }
                } else {
                    closeDrawer({ restoreFocus: false, animate: false });
                }
            };

            const setActiveTocItem = (targetId) => {
                tocList.querySelectorAll(".toc-item").forEach((item) => {
                    item.classList.toggle("active", item.getAttribute("data-target") === targetId);
                });
            };

            mobileNavToggle.addEventListener("click", () => (drawerOpen ? closeDrawer() : openDrawer()));
            mobileNavClose.addEventListener("click", () => closeDrawer({ restoreFocus: true }));
            mobileNavBackdrop.addEventListener("click", () => closeDrawer({ restoreFocus: false }));
            mobileNavBackdrop.addEventListener("touchmove", (e) => { if (drawerOpen) e.preventDefault(); }, { passive: false });
            sidebar.addEventListener("transitionend", (e) => {
                if (e.target === sidebar && e.propertyName === "transform" && !drawerOpen) {
                    sidebar.classList.remove("drawer-animated");
                    mobileNavBackdrop.classList.remove("drawer-animated");
                }
            });
            document.addEventListener("keydown", (e) => {
                if (!drawerOpen) return;
                if (e.key === "Escape") {
                    e.preventDefault();
                    closeDrawer({ restoreFocus: true });
                    return;
                }
                if (e.key === "Tab") {
                    const focusables = getSidebarFocusableElements();
                    if (focusables.length === 0) return;
                    const first = focusables[0];
                    const last = focusables[focusables.length - 1];
                    const active = document.activeElement;
                    if (!sidebar.contains(active)) {
                        e.preventDefault();
                        (e.shiftKey ? last : first).focus();
                    } else if (e.shiftKey && active === first) {
                        e.preventDefault();
                        last.focus();
                    } else if (!e.shiftKey && active === last) {
                        e.preventDefault();
                        first.focus();
                    }
                }
            });
            if (typeof mobileMql.addEventListener === "function") {
                mobileMql.addEventListener("change", syncDrawerForViewport);
            } else if (typeof mobileMql.addListener === "function") {
                mobileMql.addListener(syncDrawerForViewport);
            }

            const fitOverflowingInlineMath = (root) => {
                const container = (root && typeof root.querySelectorAll === "function") ? root : document;
                const selector = container === document ? ".chat-document .math-inline" : ".math-inline";
                container.querySelectorAll(selector).forEach((el) => {
                    const katexEl = el.querySelector(".katex");
                    if (!katexEl) return;
                    let blockParent = el.parentElement;
                    while (blockParent && window.getComputedStyle(blockParent).display === "inline") {
                        blockParent = blockParent.parentElement;
                    }
                    if (!blockParent) return;
                    const pStyle = window.getComputedStyle(blockParent);
                    const padX = parseFloat(pStyle.paddingLeft || "0") + parseFloat(pStyle.paddingRight || "0");
                    const available = blockParent.clientWidth - padX - 2;
                    if (available <= 0) return;
                    el.classList.remove("math-inline-scroll");
                    let maxBaseWidth = 0;
                    katexEl.querySelectorAll(".katex-html > .base").forEach((b) => {
                        const w = b.getBoundingClientRect().width;
                        if (w > maxBaseWidth) maxBaseWidth = w;
                    });
                    if (maxBaseWidth > available) el.classList.add("math-inline-scroll");
                });
            };

            const syncSectionDividers = (query) => {
                if (!documentRoot) return;
                const dividers = documentRoot.querySelectorAll(":scope > hr.section-divider");
                if (dividers.length === 0) return;
                if (query === "") {
                    dividers.forEach((hr) => { hr.style.display = ""; });
                    return;
                }
                const flowNodes = Array.from(documentRoot.children).filter(
                    (el) => el.classList.contains("archive-section") || el.classList.contains("section-divider")
                );
                let hasVisibleBefore = false;
                let pendingDivider = null;
                flowNodes.forEach((node) => {
                    if (node.classList.contains("archive-section")) {
                        if (node.style.display !== "none") {
                            if (pendingDivider) {
                                pendingDivider.style.display = "";
                                pendingDivider = null;
                            }
                            hasVisibleBefore = true;
                        }
                    } else {
                        node.style.display = "none";
                        if (hasVisibleBefore && !pendingDivider) pendingDivider = node;
                    }
                });
            };

            const applySearchFilter = () => {
                const rawValue = searchInput.value;
                const query = rawValue.toLowerCase().trim();
                const hasFilter = query.length > 0;
                searchWrapper.classList.toggle("has-value", rawValue.length > 0);
                mobileNavToggle.classList.toggle("has-filter", hasFilter);
                mobileNavToggle.setAttribute(
                    "aria-label",
                    hasFilter ? "Open contents and search (filter active)" : "Open contents and search"
                );

                let matchedSections = 0;
                let visibleTocItems = 0;
                const revealedSections = [];

                sections.forEach((section) => {
                    const sectionText = section.dataset.searchText || section.textContent.toLowerCase();
                    const targetTOCItem = tocItemBySectionId.get(section.id);
                    if (query === "" || sectionText.includes(query)) {
                        const wasHidden = section.style.display === "none";
                        section.style.display = "";
                        if (wasHidden) revealedSections.push(section);
                        matchedSections += 1;
                        if (targetTOCItem) {
                            targetTOCItem.style.display = "";
                            visibleTocItems += 1;
                        }
                    } else {
                        section.style.display = "none";
                        if (targetTOCItem) targetTOCItem.style.display = "none";
                    }
                });

                syncSectionDividers(query);
                if (revealedSections.length > 0) {
                    revealedSections.forEach((section) => fitOverflowingInlineMath(section));
                }

                if (query !== "" && matchedSections === 0) {
                    tocEmpty.textContent = "No matching sections";
                    tocEmpty.hidden = false;
                    searchEmptyState.hidden = false;
                } else if (query !== "" && visibleTocItems === 0) {
                    tocEmpty.textContent = "Matching content has no headings";
                    tocEmpty.hidden = false;
                    searchEmptyState.hidden = true;
                } else if (tocList.children.length === 0) {
                    tocEmpty.textContent = "No headings in this document";
                    tocEmpty.hidden = false;
                    searchEmptyState.hidden = true;
                } else {
                    tocEmpty.hidden = true;
                    searchEmptyState.hidden = true;
                }
            };

            const clearSearch = (focusInput = false) => {
                searchInput.value = "";
                applySearchFilter();
                if (focusInput) searchInput.focus({ preventScroll: true });
            };

            searchInput.addEventListener("input", applySearchFilter);
            searchInput.addEventListener("keydown", (e) => {
                if (e.key === "Enter" && isMobileViewport()) {
                    e.preventDefault();
                    searchInput.blur();
                }
            });
            searchClearBtn.addEventListener("click", () => clearSearch(true));
            searchEmptyResetBtn.addEventListener("click", () => clearSearch(false));

            function rebuildDocument(opts = {}) {
                if (activeObserver) activeObserver.disconnect();
                tocList.innerHTML = "";
                tocItemBySectionId.clear();
                sections = Array.from(documentRoot.querySelectorAll(".archive-section"));

                sections.forEach((section) => {
                    section.dataset.searchText = section.textContent.toLowerCase();
                    const heading = section.querySelector("h1, h2, h3");
                    if (!heading) return;

                    const sectionId = section.id;
                    const li = document.createElement("li");
                    li.className = "toc-item toc-" + heading.tagName.toLowerCase();
                    li.setAttribute("data-target", sectionId);

                    const a = document.createElement("a");
                    a.href = "#" + sectionId;
                    a.innerHTML = heading.innerHTML;
                    a.querySelectorAll("a").forEach((nestedLink) => nestedLink.replaceWith(...nestedLink.childNodes));
                    a.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));

                    a.addEventListener("click", (e) => {
                        e.preventDefault();
                        setActiveTocItem(sectionId);
                        lockObserverForProgrammaticScroll();
                        const wasDrawerOpen = isMobileViewport() && drawerOpen;
                        if (wasDrawerOpen) closeDrawer({ restoreFocus: false });
                        section.scrollIntoView({ behavior: reducedMotionMql.matches ? "auto" : "smooth", block: "start" });
                        if (wasDrawerOpen) {
                            if (!section.hasAttribute("tabindex")) section.setAttribute("tabindex", "-1");
                            section.focus({ preventScroll: true });
                        }
                    });

                    li.appendChild(a);
                    tocList.appendChild(li);
                    tocItemBySectionId.set(sectionId, li);
                });

                prepareTables(document);
                renderAllMath(document);
                decorateCodeBlocks(document);
                decorateAlerts(document);
                renderMermaidDiagrams(document);
                fitOverflowingInlineMath();
                if (document.fonts && document.fonts.ready) {
                    document.fonts.ready.then(() => fitOverflowingInlineMath());
                }

                activeObserver = new IntersectionObserver((entries) => {
                    if (suppressObserver) return;
                    entries.forEach((entry) => {
                        if (entry.isIntersecting) setActiveTocItem(entry.target.id);
                    });
                }, { root: null, rootMargin: "-10% 0px -70% 0px", threshold: 0 });
                sections.forEach((section) => activeObserver.observe(section));

                if (opts.preserveSearch) {
                    applySearchFilter();
                } else {
                    clearSearch(false);
                }
            }

            syncDrawerForViewport();
            rebuildDocument({ preserveSearch: false });

            let resizeTimer = null;
            window.addEventListener("resize", () => {
                clearTimeout(resizeTimer);
                resizeTimer = setTimeout(() => fitOverflowingInlineMath(), 120);
            });

            ${liveUpdateScript}
        });
    <\/script>
</body>
</html>`;
    }

    function buildPrintDocument(options = {}) {
        const {
            title = "MathMD Study Notes",
            bodyHtml = "",
            theme = "dark",
            mode = "desktop",
            assetMode = "local",
            baseHref = ""
        } = options;

        const isMobile = mode === "mobile";
        const isLight = theme === "light";
        const useCdn = assetMode === "cdn";

        const extraStyles = [];
        if (isLight) extraStyles.push(DESKTOP_PRINT_LIGHT_CSS);
        if (isMobile) {
            extraStyles.push(MOBILE_PRINT_CSS);
            if (isLight) extraStyles.push(MOBILE_PRINT_LIGHT_CSS);
        }

        const bodyClasses = [];
        if (isMobile) bodyClasses.push("mobile-pdf");
        if (isLight) bodyClasses.push("theme-light");
        const editionBadge = isMobile ? "Mobile PDF" : "A4 PDF";
        const baseTag = !useCdn && baseHref ? `<base href="${escapeAttr(baseHref)}">\n    ` : "";
        const fontTag = hasDevanagari(title + " " + bodyHtml)
            ? `<link rel="stylesheet" href="${DEVANAGARI_FONT_CSS}">\n    `
            : "";
        const katexCssTag = useCdn
            ? `<link rel="stylesheet" href="${escapeAttr(KATEX_CDN_CSS)}" integrity="${KATEX_CDN_CSS_SRI}" crossorigin="anonymous">`
            : `<link rel="stylesheet" href="vendor/katex/katex.min.css">`;
        const katexJsTag = useCdn
            ? `<script src="${escapeAttr(KATEX_CDN_JS)}" integrity="${KATEX_CDN_JS_SRI}" crossorigin="anonymous"><\/script>`
            : `<script src="vendor/katex/katex.min.js"><\/script>`;

        return `<!DOCTYPE html>
<!-- mathmd-pdf-payload -->
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    ${baseTag}<title>${escapeHtmlText(title)}</title>
    ${fontTag}${katexCssTag}
    <style>${BASE_SHARED_CSS}${DESKTOP_PRINT_DARK_CSS}${extraStyles.join("\n")}</style>
</head>
<body class="${bodyClasses.join(" ")}">
    <div class="app-container">
        <main class="main-content">
            <header class="document-header">
                <div class="badge-row">
                    <div class="badge interactive">MathMD Export</div>
                    <div class="badge">${editionBadge}</div>
                </div>
                <h1 class="doc-title">${escapeHtmlText(title)}</h1>
            </header>

            <article class="chat-document" id="document-root">
                ${bodyHtml}
            </article>
        </main>
    </div>

    ${katexJsTag}
    <script>
        ${SHARED_RUNTIME_JS}

        function prepareMobilePdfLayout() {
            if (!document.body.classList.contains("mobile-pdf")) return;
            document.querySelectorAll(".chat-document h1, .chat-document h2, .chat-document h3").forEach((h) => {
                const next = h.nextElementSibling;
                if (
                    next &&
                    next.tagName === "P" &&
                    next.nextElementSibling &&
                    next.textContent.trim().length > 0 &&
                    next.textContent.trim().length <= 160
                ) {
                    next.classList.add("mobile-lead-subtitle");
                }
            });

            const scaleKatexToFit = (katexEl, measureWidthFn, available, minScale) => {
                katexEl.style.removeProperty("font-size");
                const actual = measureWidthFn();
                if (!(available > 0 && actual > available)) return;
                const basePx = parseFloat(window.getComputedStyle(katexEl).fontSize || "15");
                const ratio = Math.max(minScale, (available / actual) * 0.97);
                katexEl.style.setProperty("font-size", (basePx * ratio).toFixed(2) + "px", "important");
                const after = measureWidthFn();
                if (after > available) {
                    const refined = Math.max(minScale, ratio * (available / after) * 0.97);
                    katexEl.style.setProperty("font-size", (basePx * refined).toFixed(2) + "px", "important");
                }
            };

            document.querySelectorAll(".math-block").forEach((block) => {
                const katexEl = block.querySelector(".katex-display > .katex") || block.querySelector(".katex");
                if (!katexEl) return;
                const style = window.getComputedStyle(block);
                const padX = parseFloat(style.paddingLeft || "0") + parseFloat(style.paddingRight || "0");
                const available = block.clientWidth - padX - 4;
                scaleKatexToFit(katexEl, () => katexEl.scrollWidth, available, 0.22);
            });

            document.querySelectorAll(".math-inline").forEach((inline) => {
                const katexEl = inline.querySelector(".katex");
                if (!katexEl) return;
                let blockParent = inline.parentElement;
                while (blockParent && window.getComputedStyle(blockParent).display === "inline") {
                    blockParent = blockParent.parentElement;
                }
                if (!blockParent) return;
                const pStyle = window.getComputedStyle(blockParent);
                const padX = parseFloat(pStyle.paddingLeft || "0") + parseFloat(pStyle.paddingRight || "0");
                const available = blockParent.clientWidth - padX - 4;
                const measureMaxBase = () => {
                    let maxW = 0;
                    katexEl.querySelectorAll(".katex-html > .base").forEach((b) => {
                        const w = b.getBoundingClientRect().width;
                        if (w > maxW) maxW = w;
                    });
                    return maxW;
                };
                scaleKatexToFit(katexEl, measureMaxBase, available, 0.25);
            });

            document.querySelectorAll("table.responsive-card-table > tbody > tr").forEach((row) => {
                row.classList.remove("allow-card-split");
                if (row.getBoundingClientRect().height > 520) {
                    row.classList.add("allow-card-split");
                }
            });
        }

        window.__printReady = new Promise((resolve) => {
            let resolved = false;
            const markReady = () => {
                if (resolved) return;
                resolved = true;
                prepareMobilePdfLayout();
                requestAnimationFrame(() => requestAnimationFrame(() => {
                    document.body.setAttribute("data-pdf-ready", "true");
                    resolve();
                }));
            };
            document.addEventListener("DOMContentLoaded", async () => {
                prepareTables(document);
                renderAllMath(document);
                decorateCodeBlocks(document);
                decorateAlerts(document);
                setTimeout(markReady, 6000);
                try {
                    await renderMermaidDiagrams(document);
                } catch (_) {}
                prepareMobilePdfLayout();
                if (document.fonts && document.fonts.ready) {
                    document.fonts.ready.then(markReady, markReady);
                } else {
                    markReady();
                }
            });
        });
        window.addEventListener("beforeprint", prepareMobilePdfLayout);
    <\/script>
</body>
</html>`;
    }

    function downloadHtmlFile({ title, bodyHtml, theme }) {
        const htmlContent = buildArchiveDocument({
            title,
            bodyHtml,
            theme,
            assetMode: "cdn"
        });
        const blob = new Blob([htmlContent], { type: "text/html;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = slugifyFilename(title);
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    function printPdf({ title, bodyHtml, theme, mode }) {
        return new Promise((resolve, reject) => {
            const baseHref = new URL("./", global.location.href).href;
            const printHtml = buildPrintDocument({
                title,
                bodyHtml,
                theme,
                mode,
                baseHref
            });

            let frame = document.getElementById("print-frame");
            if (!frame) {
                frame = document.createElement("iframe");
                frame.id = "print-frame";
                frame.setAttribute("aria-hidden", "true");
                frame.style.position = "fixed";
                frame.style.left = "-9999px";
                frame.style.top = "0";
                frame.style.width = mode === "mobile" ? "420px" : "820px";
                frame.style.height = "900px";
                frame.style.border = "0";
                frame.style.visibility = "hidden";
                frame.style.pointerEvents = "none";
                document.body.appendChild(frame);
            } else {
                frame.style.width = mode === "mobile" ? "420px" : "820px";
            }

            frame.onload = async () => {
                try {
                    const win = frame.contentWindow;
                    if (win && win.__printReady) {
                        await win.__printReady;
                    }
                    if (win) {
                        win.focus();
                        win.print();
                    }
                    resolve();
                } catch (err) {
                    reject(err);
                }
            };
            frame.srcdoc = printHtml;
        });
    }

    async function downloadPdfViaCloud({ title, bodyHtml, theme, mode, turnstileToken = "", workerUrl = PDF_WORKER_URL }) {
        const filename = slugifyPdfFilename(title, mode);
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 35000);

        let response;
        try {
            response = await fetch(workerUrl, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "X-MathMD-Client": "web-v2"
                },
                body: JSON.stringify({
                    title: String(title || "MathMD Study Notes"),
                    bodyHtml: String(bodyHtml || ""),
                    theme: theme === "light" ? "light" : "dark",
                    mode: mode === "mobile" ? "mobile" : "desktop",
                    filename,
                    turnstileToken: String(turnstileToken || "")
                }),
                signal: controller.signal
            });
        } finally {
            clearTimeout(timer);
        }

        const contentType = response.headers.get("Content-Type") || "";
        if (!response.ok || !contentType.includes("application/pdf")) {
            let errMessage = "Cloud PDF service unavailable.";
            let errDetail = "";
            try {
                const errJson = await response.json();
                if (errJson && errJson.error) errMessage = errJson.error;
                if (errJson && errJson.detail) errDetail = String(errJson.detail);
            } catch (_) {
                // Keep generic error message
            }
            const err = new Error(errMessage);
            err.status = response.status;
            err.detail = errDetail;
            err.isDailyLimit = /for today|daily|time limit exceeded/i.test(`${errMessage} ${errDetail}`);
            const retryHeader = Number(response.headers.get("Retry-After") || "0");
            if (Number.isFinite(retryHeader) && retryHeader > 0) {
                err.retryAfter = Math.ceil(retryHeader);
            }
            throw err;
        }

        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
        return { ok: true, filename };
    }

    global.MathMDExporter = {
        PDF_WORKER_URL,
        TURNSTILE_SITE_KEY,
        buildArchiveDocument,
        buildPrintDocument,
        downloadHtmlFile,
        downloadPdfViaCloud,
        printPdf,
        slugifyFilename,
        slugifyPdfFilename
    };
})(window);
