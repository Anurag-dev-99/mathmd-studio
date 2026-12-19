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

    function makeNonce() {
        if (global.crypto && typeof global.crypto.getRandomValues === "function") {
            const bytes = new Uint8Array(6);
            global.crypto.getRandomValues(bytes);
            return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
        }
        return Math.random().toString(36).slice(2, 12);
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
        let h1Count = 0;
        let inFence = false;

        for (let i = 0; i < lines.length; i++) {
            const trimmed = lines[i].trim();
            if (/^(`{3,}|~{3,})/.test(trimmed)) {
                inFence = !inFence;
                continue;
            }
            if (inFence) continue;
            if (trimmed.startsWith("# ")) {
                h1Count += 1;
            }
        }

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
            let body = normalized;
            if (firstHeadingIdx !== -1 && firstHeadingText === custom && h1Count === 1) {
                body = lines.slice(0, firstHeadingIdx).concat(lines.slice(firstHeadingIdx + 1)).join("\n");
            }
            return { title: custom, body };
        }

        if (firstHeadingIdx !== -1 && firstHeadingText) {
            // Keep leading H1 in body when there are multiple top-level H1 sections (e.g. Unit 1, Unit 2)
            const remaining = h1Count > 1
                ? normalized
                : lines.slice(0, firstHeadingIdx).concat(lines.slice(firstHeadingIdx + 1)).join("\n");
            return { title: firstHeadingText, body: remaining };
        }

        const fromFile = deriveFilenameTitle(uploadedFilename);
        if (fromFile) {
            return { title: fromFile, body: normalized };
        }

        return { title: "MathMD Study Notes", body: normalized };
    }

    function shieldFencedCodeBlocks(mdText, codeStore, nonce) {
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
                out.push(`MMDCODE${nonce}X${idx}Z`);
            } else {
                out.push(lines[i]);
                i += 1;
            }
        }
        return out.join("\n");
    }

    function isLikelyTableLine(text, matchOffset) {
        const lineStart = text.lastIndexOf("\n", matchOffset - 1) + 1;
        const lineEndRaw = text.indexOf("\n", matchOffset);
        const lineEnd = lineEndRaw === -1 ? text.length : lineEndRaw;
        const line = text.slice(lineStart, lineEnd);
        // Count unescaped pipe characters on this line
        const unescapedPipes = line.replace(/\\\|/g, "").split("|").length - 1;
        return unescapedPipes >= 2;
    }

    function cleanTableMathPipes(tex, inTableRow) {
        if (!inTableRow) return tex;
        // Inside GFM tables, ChatGPT/Gemini escape single pipe as \| so the cell doesn't split.
        // Convert single \| -> | while preserving doubled \\| as \| (real norm bar).
        return tex
            .replace(/\\\\\|/g, "\u0000NORM\u0000")
            .replace(/(?<!\\)\\\|/g, "|")
            .replace(/\u0000NORM\u0000/g, "\\|");
    }

    function isLikelyCurrencySpan(inner) {
        const trimmed = inner.trim();
        // Reject currency spans ending in a connector/hyphen like "$50-", "$50 to ", "$50) and ("
        if (/^\d[\d,.]*\s*[-–—]\s*$/.test(trimmed)) return true;
        if (/^\d[\d,.]*\)?\s+(?:to|and|or|per|vs\.?)\s*\(?$/i.test(trimmed)) return true;
        return false;
    }

    function normalizePandocRawTex(mdText) {
        if (!mdText.includes("{=tex}")) return mdText;

        const cleanPandocMathBody = (raw) => String(raw || "")
            .replace(/```\{=tex\}\s*\n?([\s\S]*?)```/g, "$1")
            .replace(/`([^`\n]+)`\{=tex\}/g, "$1")
            .replace(/\\([\^_<>[\]|])/g, "$1");

        // 1. Clean \[ ... \] display math blocks containing Pandoc {=tex} fragments
        let out = mdText.replace(/^\\\[([\s\S]*?)\\\][ \t]*$/gm, (_, inner) => {
            if (!inner.includes("{=tex}") && !/\\[\^_<>[\]|]/.test(inner)) {
                return `\\[${inner}\\]`;
            }
            return `\\[\n${cleanPandocMathBody(inner).trim()}\n\\]`;
        });

        // 2. Clean inline (...) expressions that contain Pandoc `...`{=tex} fragments
        out = out.replace(/\(([^()\n]*`[^`\n]+`\{=tex\}[^()\n]*)\)/g, (_, inner) => {
            return `$${cleanPandocMathBody(inner).trim()}$`;
        });

        // 3. Clean any remaining standalone `...`{=tex} spans
        out = out.replace(/`([^`\n]+)`\{=tex\}/g, (_, inner) => `$${inner.trim()}$`);
        return out;
    }

    function protectMath(mdText, nonceInput) {
        const nonce = nonceInput || makeNonce();
        const codeStore = [];
        let text = shieldFencedCodeBlocks(normalizePandocRawTex(mdText), codeStore, nonce);

        // Shield inline code spans (up to matching backtick count, never spanning blank lines)
        text = text.replace(/(`+)(?!`)((?:(?!\n\n)[\s\S])+?)(?<!`)\1(?!`)/g, (match) => {
            const idx = codeStore.length;
            codeStore.push(match);
            return `MMDCODE${nonce}X${idx}Z`;
        });

        const mathStore = [];
        const saveBlock = (rawMatch, inner) => {
            const idx = mathStore.length;
            mathStore.push({ tex: String(inner || "").trim(), block: true, raw: rawMatch });
            return `MMDBLOCK${nonce}X${idx}Z`;
        };
        const saveInline = (rawMatch, inner, offset, fullStr) => {
            const inTable = isLikelyTableLine(fullStr, offset);
            const cleaned = cleanTableMathPipes(String(inner || "").trim(), inTable);
            const idx = mathStore.length;
            mathStore.push({ tex: cleaned, block: false, raw: rawMatch });
            return `MMDINLINE${nonce}X${idx}Z`;
        };

        // 1. Explicit block math: $$...$$ and \[...\]
        text = text.replace(/\$\$([\s\S]*?)\$\$/g, (m, inner) => saveBlock(m, inner));
        text = text.replace(/\\\[([\s\S]*?)\\\]/g, (m, inner) => saveBlock(m, inner));

        // 2. Bare top-level LaTeX display environments (e.g. ChatGPT \begin{align*}...\end{align*} without $$)
        text = text.replace(
            /\\begin\{(align\*?|aligned|equation\*?|gather\*?|multline\*?|cases|pmatrix|bmatrix|vmatrix|Bmatrix|Vmatrix|matrix|split)\}([\s\S]*?)\\end\{\1\}/g,
            (m) => saveBlock(m, m)
        );

        // 3. Explicit inline math: \(...\)
        text = text.replace(/\\\(([\s\S]*?)\\\)/g, (m, inner, offset, fullStr) =>
            saveInline(m, inner, offset, fullStr)
        );

        // 4. Standard single-dollar inline math: $...$ (Pandoc closing-(?!\d) currency guard)
        text = text.replace(
            /(?<!\\)\$(?!\$)(?!\s)([^\n$]+?)(?<!\s)(?<!\\)\$(?!\$)(?!\d)/g,
            (m, inner, offset, fullStr) => {
                if (isLikelyCurrencySpan(inner)) return m;
                return saveInline(m, inner, offset, fullStr);
            }
        );

        // 5. Gemini padded inline math: $ x + y $ (strict: must look like math and not currency)
        text = text.replace(
            /(?<!\\)\$(?!\$)[ \t]([^\n$]+?)[ \t](?<!\\)\$(?!\$)(?!\d)/g,
            (m, inner, offset, fullStr) => {
                const trimmed = inner.trim();
                if (!trimmed || isLikelyCurrencySpan(trimmed)) return m;
                if (!(/[=+\-*/^_\\<>()[\]{}|]/.test(trimmed) || /^[a-zA-Z]$/.test(trimmed))) {
                    return m;
                }
                return saveInline(m, trimmed, offset, fullStr);
            }
        );

        const codeRe = new RegExp(`MMDCODE${nonce}X(\\d+)Z`, "g");
        text = text.replace(codeRe, (_, idx) => codeStore[Number(idx)]);
        // Never allow shielded code placeholders to leak inside extracted math expressions
        for (const entry of mathStore) {
            if (entry.tex.includes(nonce)) {
                entry.tex = entry.tex.replace(codeRe, (_, idx) => codeStore[Number(idx)]);
            }
            if (entry.raw && entry.raw.includes(nonce)) {
                entry.raw = entry.raw.replace(codeRe, (_, idx) => codeStore[Number(idx)]);
            }
        }
        return { protectedMd: text, mathStore, nonce };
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
        // Block protocol-relative URLs like //evil.com
        if (val.startsWith("//")) return false;
        if (val.startsWith("#") || val.startsWith("/") || val.startsWith("./") || val.startsWith("../")) {
            return true;
        }
        const lower = val.replace(/[\u0000-\u0020]+/g, "").toLowerCase();
        return lower.startsWith("https://") || lower.startsWith("http://") || lower.startsWith("mailto:");
    }

    function isSafeImageSrc(raw) {
        const val = String(raw || "").trim();
        if (!val || val.startsWith("//")) return false;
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

    function sanitizeDomFragment(root, doc) {
        const cleanNode = (node) => {
            const children = Array.from(node.childNodes);
            for (const child of children) {
                if (child.nodeType === 8) {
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
                    cleanNode(child);
                    const frag = doc.createDocumentFragment();
                    while (child.firstChild) frag.appendChild(child.firstChild);
                    child.replaceWith(frag);
                    continue;
                }

                for (const attr of Array.from(child.attributes)) {
                    const name = attr.name.toLowerCase();
                    const value = attr.value;
                    if (name.startsWith("on") || name === "style" || name === "srcdoc" || name === "id") {
                        child.removeAttribute(attr.name);
                        continue;
                    }
                    if (name === "class") {
                        // Only preserve safe language-* classes on <code>; prevent UI class spoofing
                        if (tag === "code") {
                            const langClasses = value
                                .split(/\s+/)
                                .filter((c) => /^language-[a-zA-Z0-9_-]{1,30}$/.test(c));
                            if (langClasses.length > 0) child.setAttribute("class", langClasses.join(" "));
                            else child.removeAttribute("class");
                        } else {
                            child.removeAttribute("class");
                        }
                    } else if (tag === "a" && name === "href") {
                        if (isSafeHref(value)) {
                            const trimmedHref = value.trim();
                            child.setAttribute("href", trimmedHref);
                            if (/^https?:\/\//i.test(trimmedHref)) {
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
                        // Safe formatting/metadata attribute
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

        cleanNode(root);
    }

    function restoreMathInDom(root, mathStore, nonce, doc) {
        if (!mathStore || mathStore.length === 0) return;

        const tokenRe = new RegExp(`MMD(BLOCK|INLINE)${nonce}X(\\d+)Z`, "g");
        const soloBlockRe = new RegExp(`^\\s*MMDBLOCK${nonce}X(\\d+)Z\\s*$`);

        // 1. Inside attributes (alt/title), replace placeholders back with plain raw text (never HTML!)
        root.querySelectorAll("[alt], [title]").forEach((el) => {
            for (const attrName of ["alt", "title"]) {
                if (!el.hasAttribute(attrName)) continue;
                const val = el.getAttribute(attrName) || "";
                if (!val.includes(nonce)) continue;
                const restored = val.replace(tokenRe, (_, _kind, idx) => {
                    const entry = mathStore[Number(idx)];
                    return entry ? entry.raw : "";
                });
                el.setAttribute(attrName, restored);
            }
        });

        // 2. Replace <p> containing ONLY a single block math placeholder with <div class="math-block">
        Array.from(root.querySelectorAll("p")).forEach((p) => {
            if (p.childNodes.length === 1 && p.firstChild.nodeType === 3) {
                const match = p.firstChild.nodeValue.match(soloBlockRe);
                if (match) {
                    const entry = mathStore[Number(match[1])];
                    if (entry) {
                        const div = doc.createElement("div");
                        div.className = "math-block";
                        div.textContent = entry.tex;
                        p.replaceWith(div);
                    }
                }
            }
        });

        // 3. Walk remaining TEXT_NODEs only (never touches HTML syntax or attributes)
        const textNodes = [];
        const collectTextNodes = (node) => {
            for (const child of node.childNodes) {
                if (child.nodeType === 3) {
                    if (child.nodeValue && child.nodeValue.includes(nonce)) {
                        textNodes.push(child);
                    }
                } else if (child.nodeType === 1) {
                    const tag = child.tagName.toLowerCase();
                    if (tag !== "code" && tag !== "pre") {
                        collectTextNodes(child);
                    }
                }
            }
        };
        collectTextNodes(root);

        for (const textNode of textNodes) {
            const text = textNode.nodeValue;
            const frag = doc.createDocumentFragment();
            let lastIdx = 0;
            tokenRe.lastIndex = 0;
            let match;

            while ((match = tokenRe.exec(text)) !== null) {
                if (match.index > lastIdx) {
                    frag.appendChild(doc.createTextNode(text.slice(lastIdx, match.index)));
                }
                const kind = match[1];
                const entry = mathStore[Number(match[2])];
                if (entry) {
                    const el = doc.createElement(kind === "BLOCK" ? "div" : "span");
                    el.className = kind === "BLOCK" ? "math-block" : "math-inline";
                    el.textContent = entry.tex;
                    frag.appendChild(el);
                }
                lastIdx = tokenRe.lastIndex;
            }

            if (lastIdx < text.length) {
                frag.appendChild(doc.createTextNode(text.slice(lastIdx)));
            }
            textNode.replaceWith(frag);
        }
    }

    function wrapSectionsInDom(root, doc) {
        const container = doc.createElement("div");
        let sectionCounter = 1;
        let currentSection = null;

        const hasMeaningfulContent = (sec) => {
            if (!sec) return false;
            return Array.from(sec.childNodes).some((n) => {
                if (n.nodeType === 1) return true;
                return n.nodeType === 3 && n.nodeValue.trim().length > 0;
            });
        };

        const flushSection = () => {
            if (hasMeaningfulContent(currentSection)) {
                container.appendChild(currentSection);
                sectionCounter += 1;
            }
            currentSection = null;
        };

        const ensureSection = () => {
            if (!currentSection) {
                currentSection = doc.createElement("div");
                currentSection.className = "archive-section";
                currentSection.id = `section-${sectionCounter}`;
            }
            return currentSection;
        };

        const topNodes = Array.from(root.childNodes);
        for (const node of topNodes) {
            if (node.nodeType === 3 && !node.nodeValue.trim()) {
                continue;
            }
            if (node.nodeType === 1) {
                const tag = node.tagName.toLowerCase();
                if (tag === "h1" || tag === "h2" || tag === "h3") {
                    flushSection();
                    ensureSection().appendChild(node);
                    continue;
                }
                if (tag === "hr") {
                    flushSection();
                    const hr = doc.createElement("hr");
                    hr.className = "section-divider";
                    container.appendChild(hr);
                    continue;
                }
            }
            ensureSection().appendChild(node);
        }

        flushSection();
        return container.innerHTML;
    }

    // Fallback pipeline for non-DOM environments (e.g. Node unit scripts)
    function sanitizeHtmlFallback(rawHtml) {
        return String(rawHtml || "")
            .replace(/<(script|style|iframe|object|embed|svg|math|form|meta|link|base)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
            .replace(/<(script|style|iframe|object|embed|meta|link|base)\b[^>]*\/?>/gi, "")
            .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
            .replace(/\b(href|src)\s*=\s*(?:"\s*(?:javascript:|\/\/)[^"]*"|'\s*(?:javascript:|\/\/)[^']*')/gi, "");
    }

    function buildSectionsHtmlFallback(htmlRaw) {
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

    function restoreMathFallback(htmlText, mathStore, nonce) {
        const blockRe = new RegExp(`<p>\\s*MMDBLOCK${nonce}X(\\d+)Z\\s*</p>|MMDBLOCK${nonce}X(\\d+)Z`, "g");
        const inlineRe = new RegExp(`MMDINLINE${nonce}X(\\d+)Z`, "g");
        let out = htmlText.replace(blockRe, (_, i1, i2) => {
            const entry = mathStore[Number(i1 !== undefined ? i1 : i2)];
            return entry ? `<div class="math-block">${escapeHtml(entry.tex, true)}</div>` : "";
        });
        out = out.replace(inlineRe, (_, idx) => {
            const entry = mathStore[Number(idx)];
            return entry ? `<span class="math-inline">${escapeHtml(entry.tex, true)}</span>` : "";
        });
        return out;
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

        const { protectedMd, mathStore, nonce } = protectMath(body);
        const rawHtml = global.marked
            ? global.marked.parse(protectedMd, { gfm: true, breaks: false })
            : `<p>${escapeHtml(protectedMd, true)}</p>`;

        let bodyHtml;
        if (global.document && typeof global.document.createElement === "function") {
            const doc = global.document;
            const tpl = doc.createElement("template");
            tpl.innerHTML = rawHtml;
            sanitizeDomFragment(tpl.content, doc);
            restoreMathInDom(tpl.content, mathStore, nonce, doc);
            bodyHtml = wrapSectionsInDom(tpl.content, doc);
        } else {
            const safeHtml = sanitizeHtmlFallback(rawHtml);
            const sectioned = buildSectionsHtmlFallback(safeHtml);
            bodyHtml = restoreMathFallback(sectioned, mathStore, nonce);
        }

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
        protectMath
    };
})(window);
