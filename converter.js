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

        const sectionedHtml = buildSectionsHtml(rawHtml);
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
        buildSectionsHtml,
        restoreMath
    };
})(window);
