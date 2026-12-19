(function (global) {
    "use strict";

    function escapeHtml(str, escapeQuotes) {
        let out = String(str)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;");
        if (escapeQuotes) {
            out = out.replace(/"/g, "&quot;").replace(/'/g, "&#39;");
        }
        return out;
    }

    function deriveFilenameTitle(filename) {
        if (!filename) return "";
        const stem = String(filename).replace(/^.*[\\/]/, "").replace(/\.[^.]+$/, "");
        const words = stem.replace(/[_-]+/g, " ").trim();
        if (!words) return "";
        return words.replace(/\b\w/g, (ch) => ch.toUpperCase());
    }

    function extractTitleAndBody(mdContent, customTitle, uploadedFilename) {
        const normalized = String(mdContent || "").replace(/\r\n?/g, "\n");
        const lines = normalized.split("\n");
        const custom = String(customTitle || "").trim();

        let firstHeadingIdx = -1;
        let firstHeadingText = "";

        for (let i = 0; i < lines.length; i++) {
            const trimmed = lines[i].trim();
            if (!trimmed) continue;
            if (trimmed.startsWith("# ")) {
                firstHeadingIdx = i;
                firstHeadingText = trimmed.slice(2).trim();
            }
            break;
        }

        if (custom) {
            // Keep body intact unless leading H1 already duplicates the custom title
            let body = normalized;
            if (firstHeadingIdx !== -1 && firstHeadingText === custom) {
                body = lines.slice(0, firstHeadingIdx).concat(lines.slice(firstHeadingIdx + 1)).join("\n");
            }
            return { title: custom, body };
        }

        if (firstHeadingIdx !== -1 && firstHeadingText) {
            const remaining = lines.slice(0, firstHeadingIdx).concat(lines.slice(firstHeadingIdx + 1)).join("\n");
            return { title: firstHeadingText, body: remaining };
        }

        const fromFile = deriveFilenameTitle(uploadedFilename);
        if (fromFile) {
            return { title: fromFile, body: normalized };
        }

        return { title: "MathMD Study Notes", body: normalized };
    }

    function shieldFencedCodeBlocks(mdText, codeStore) {
        const lines = mdText.split("\n");
        const out = [];
        let i = 0;

        while (i < lines.length) {
            const openMatch = lines[i].match(/^[ \t]*(`{3,}|~{3,})(.*)$/);
            if (openMatch) {
                const fence = openMatch[1];
                const fenceChar = fence[0];
                const fenceLen = fence.length;
                const info = openMatch[2] || "";
                // CommonMark rule: backtick code fence info string cannot contain backticks
                if (fenceChar === "`" && info.includes("`")) {
                    out.push(lines[i]);
                    i += 1;
                    continue;
                }
                const closeRe = new RegExp(`^[ \\t]*${fenceChar}{${fenceLen},}[ \\t]*$`);
                const blockLines = [lines[i]];
                i += 1;
                while (i < lines.length) {
                    blockLines.push(lines[i]);
                    if (closeRe.test(lines[i])) {
                        i += 1;
                        break;
                    }
                    i += 1;
                }
                const idx = codeStore.length;
                codeStore.push(blockLines.join("\n"));
                out.push(`@@CODE_${idx}@@`);
            } else {
                out.push(lines[i]);
                i += 1;
            }
        }
        return out.join("\n");
    }

    function protectMath(mdText) {
        const codeStore = [];
        let text = shieldFencedCodeBlocks(mdText, codeStore);

        // Shield inline code spans (up to matching backtick count, never spanning blank lines)
        text = text.replace(/(`+)(?!`)((?:(?!\n\n)[\s\S])+?)(?<!`)\1(?!`)/g, (match) => {
            const idx = codeStore.length;
            codeStore.push(match);
            return `@@CODE_${idx}@@`;
        });

        const mathStore = [];
        const saveBlock = (_, inner) => {
            const idx = mathStore.length;
            mathStore.push({ tex: inner.trim(), block: true });
            return `@@MATHBLOCK_${idx}@@`;
        };
        const saveInline = (_, inner) => {
            const idx = mathStore.length;
            mathStore.push({ tex: inner, block: false });
            return `@@MATHINLINE_${idx}@@`;
        };

        text = text.replace(/\$\$([\s\S]*?)\$\$/g, saveBlock);
        text = text.replace(/\\\[([\s\S]*?)\\\]/g, saveBlock);
        text = text.replace(/\\\(([\s\S]*?)\\\)/g, saveInline);
        text = text.replace(/(?<!\\)\$(?!\$)(?!\s)([^\n$]+?)(?<!\s)(?<!\\)\$(?!\$)/g, saveInline);

        text = text.replace(/@@CODE_(\d+)@@/g, (_, idx) => codeStore[Number(idx)]);
        return { protectedMd: text, mathStore };
    }

    function buildSectionsHtml(htmlRaw) {
        const parts = String(htmlRaw || "").split(/(<h[1-3](?:\s[^>]*)?>|<hr\s*\/?>)/i);
        let htmlProcessed = "";
        let sectionCounter = 1;
        let currentSection = "";

        for (let i = 0; i < parts.length; i++) {
            const segment = parts[i];
            if (!segment) continue;

            if (/^<h[1-3](?:\s[^>]*)?>$/i.test(segment)) {
                if (currentSection.trim()) {
                    htmlProcessed += `<div class="archive-section" id="section-${sectionCounter}">${currentSection}</div>`;
                    sectionCounter += 1;
                    currentSection = "";
                }
                currentSection += segment;
            } else if (/^<hr\s*\/?>$/i.test(segment)) {
                if (currentSection.trim()) {
                    htmlProcessed += `<div class="archive-section" id="section-${sectionCounter}">${currentSection}</div>`;
                    sectionCounter += 1;
                    currentSection = "";
                }
                htmlProcessed += '<hr class="section-divider">';
            } else {
                currentSection += segment;
            }
        }

        if (currentSection.trim()) {
            htmlProcessed += `<div class="archive-section" id="section-${sectionCounter}">${currentSection}</div>`;
        }

        return htmlProcessed;
    }

    function restoreMath(htmlText, mathStore) {
        const renderBlock = (_, idx) => {
            const entry = mathStore[Number(idx)];
            if (!entry) return "";
            return `<div class="math-block">${escapeHtml(entry.tex, false)}</div>`;
        };
        const renderInline = (_, idx) => {
            const entry = mathStore[Number(idx)];
            if (!entry) return "";
            return `<span class="math-inline">${escapeHtml(entry.tex, false)}</span>`;
        };

        let out = htmlText.replace(/<p>\s*@@MATHBLOCK_(\d+)@@\s*<\/p>/g, renderBlock);
        out = out.replace(/@@MATHBLOCK_(\d+)@@/g, renderBlock);
        out = out.replace(/@@MATHINLINE_(\d+)@@/g, renderInline);
        return out;
    }

    const DANGEROUS_TAGS = new Set([
        "script", "style", "iframe", "object", "embed", "form", "button",
        "textarea", "select", "option", "meta", "link", "base", "svg",
        "math", "noscript", "template", "applet", "frame", "frameset"
    ]);

    const ALLOWED_TAGS = new Set([
        "h1", "h2", "h3", "h4", "h5", "h6", "p", "br", "hr",
        "strong", "b", "em", "i", "del", "s", "u", "mark", "sub", "sup",
        "blockquote", "pre", "code", "ul", "ol", "li", "dl", "dt", "dd",
        "table", "thead", "tbody", "tfoot", "tr", "th", "td",
        "a", "img", "details", "summary", "div", "span", "input"
    ]);

    function isSafeHref(raw) {
        const val = String(raw || "").trim();
        if (!val) return false;
        if (val.startsWith("#") || val.startsWith("/") || val.startsWith("./") || val.startsWith("../")) {
            return true;
        }
        const lower = val.replace(/[\u0000-\u0020]+/g, "").toLowerCase();
        return lower.startsWith("https://") || lower.startsWith("http://") || lower.startsWith("mailto:");
    }

    function isSafeImageSrc(raw) {
        const val = String(raw || "").trim();
        if (!val) return false;
        const lower = val.replace(/[\u0000-\u0020]+/g, "").toLowerCase();
        return (
            lower.startsWith("https://") ||
            lower.startsWith("http://") ||
            lower.startsWith("data:image/png;") ||
            lower.startsWith("data:image/jpeg;") ||
            lower.startsWith("data:image/jpg;") ||
            lower.startsWith("data:image/gif;") ||
            lower.startsWith("data:image/webp;")
        );
    }

    function sanitizeHtml(rawHtml) {
        const html = String(rawHtml || "");
        if (!html) return "";

        // Browser DOM sanitizer (strict tag + attribute allowlist)
        if (global.document && typeof global.document.createElement === "function") {
            const tpl = global.document.createElement("template");
            tpl.innerHTML = html;

            const cleanNode = (node) => {
                const children = Array.from(node.childNodes);
                for (const child of children) {
                    if (child.nodeType === 8) {
                        // Remove HTML comments
                        child.remove();
                        continue;
                    }
                    if (child.nodeType !== 1) continue;

                    const tag = child.tagName.toLowerCase();
                    if (DANGEROUS_TAGS.has(tag)) {
                        child.remove();
                        continue;
                    }
                    if (!ALLOWED_TAGS.has(tag)) {
                        // Unwrap unknown tags but keep sanitized inner content
                        cleanNode(child);
                        const frag = global.document.createDocumentFragment();
                        while (child.firstChild) frag.appendChild(child.firstChild);
                        child.replaceWith(frag);
                        continue;
                    }

                    // Filter attributes strictly
                    for (const attr of Array.from(child.attributes)) {
                        const name = attr.name.toLowerCase();
                        const value = attr.value;
                        if (name.startsWith("on") || name === "style" || name === "srcdoc") {
                            child.removeAttribute(attr.name);
                            continue;
                        }
                        if (name === "class") {
                            const safeClass = value.replace(/[^a-zA-Z0-9 _-]/g, "").trim();
                            if (safeClass) child.setAttribute("class", safeClass);
                            else child.removeAttribute("class");
                        } else if (name === "id") {
                            const safeId = value.replace(/[^a-zA-Z0-9_-]/g, "").trim();
                            if (safeId) child.setAttribute("id", safeId);
                            else child.removeAttribute("id");
                        } else if (tag === "a" && name === "href") {
                            if (isSafeHref(value)) {
                                child.setAttribute("href", value.trim());
                                if (/^https?:\/\//i.test(value.trim())) {
                                    child.setAttribute("target", "_blank");
                                    child.setAttribute("rel", "noopener noreferrer");
                                }
                            } else {
                                child.removeAttribute("href");
                            }
                        } else if (tag === "img" && name === "src") {
                            if (isSafeImageSrc(value)) {
                                child.setAttribute("src", value.trim());
                            } else {
                                child.removeAttribute("src");
                            }
                        } else if (tag === "input") {
                            if (name === "type" && value.toLowerCase() === "checkbox") {
                                child.setAttribute("type", "checkbox");
                            } else if (name === "checked" || name === "disabled") {
                                child.setAttribute(name, "");
                            } else {
                                child.removeAttribute(attr.name);
                            }
                        } else if (
                            name === "alt" ||
                            name === "title" ||
                            name === "colspan" ||
                            name === "rowspan" ||
                            name === "align" ||
                            name === "start" ||
                            (tag === "details" && name === "open")
                        ) {
                            // Keep safe formatting attribute
                        } else {
                            child.removeAttribute(attr.name);
                        }
                    }

                    if (tag === "input") {
                        if ((child.getAttribute("type") || "").toLowerCase() !== "checkbox") {
                            child.remove();
                            continue;
                        }
                        child.setAttribute("disabled", "");
                    }

                    cleanNode(child);
                }
            };

            cleanNode(tpl.content);
            return tpl.innerHTML;
        }

        // Fallback sanitizer for non-DOM environments (e.g. Node tests)
        return html
            .replace(/<(script|style|iframe|object|embed|svg|math|form|meta|link|base)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
            .replace(/<(script|style|iframe|object|embed|meta|link|base)\b[^>]*\/?>/gi, "")
            .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
            .replace(/\b(href|src)\s*=\s*(?:"\s*javascript:[^"]*"|'\s*javascript:[^']*')/gi, "");
    }

    function convert(mdContent, options = {}) {
        const { customTitle = "", uploadedFilename = "" } = options;
        const { title, body } = extractTitleAndBody(mdContent, customTitle, uploadedFilename);

        if (!body.trim()) {
            return {
                title,
                bodyHtml: '<div class="archive-section" id="section-1"><p>Paste Markdown on the left or click <strong>Load Sample</strong> to preview formulas, tables, and study notes.</p></div>',
                stats: { words: 0, mathCount: 0, tableCount: 0, sectionCount: 0 }
            };
        }

        const { protectedMd, mathStore } = protectMath(body);
        const rawHtml = global.marked
            ? global.marked.parse(protectedMd, { gfm: true, breaks: false })
            : `<p>${escapeHtml(protectedMd, false)}</p>`;

        const safeHtml = sanitizeHtml(rawHtml);
        const sectionedHtml = buildSectionsHtml(safeHtml);
        const bodyHtml = restoreMath(sectionedHtml, mathStore);

        const trimmedSrc = String(mdContent || "").trim();
        const words = trimmedSrc ? trimmedSrc.split(/\s+/).length : 0;
        const tableCount = (bodyHtml.match(/<table\b/gi) || []).length;
        const sectionCount = (bodyHtml.match(/class="archive-section"/g) || []).length;

        return {
            title,
            bodyHtml,
            stats: {
                words,
                mathCount: mathStore.length,
                tableCount,
                sectionCount
            }
        };
    }

    global.MathMDConverter = {
        convert,
        escapeHtml,
        extractTitleAndBody,
        protectMath,
        sanitizeHtml,
        buildSectionsHtml,
        restoreMath
    };
})(window);
