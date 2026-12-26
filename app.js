(function () {
    "use strict";

    const STORAGE_KEYS = {
        draft: "mathmd_draft",
        title: "mathmd_title",
        theme: "mathmd_theme",
        viewport: "mathmd_viewport"
    };

    const STORAGE_FALLBACK = {};

    function readStorage(key, fallback) {
        try {
            const val = window.localStorage.getItem(key);
            return val === null ? fallback : val;
        } catch (_) {
            return Object.prototype.hasOwnProperty.call(STORAGE_FALLBACK, key)
                ? STORAGE_FALLBACK[key]
                : fallback;
        }
    }

    function writeStorage(key, value) {
        try {
            window.localStorage.setItem(key, value);
        } catch (_) {
            STORAGE_FALLBACK[key] = value;
        }
    }

    document.addEventListener("DOMContentLoaded", () => {
        const mdEditor = document.getElementById("md-editor");
        const docTitleInput = document.getElementById("doc-title-input");
        const fileInput = document.getElementById("file-input");
        const btnPaste = document.getElementById("btn-paste");
        const btnUpload = document.getElementById("btn-upload");
        const btnSample = document.getElementById("btn-sample");
        const btnClear = document.getElementById("btn-clear");
        const statsBadge = document.getElementById("stats-badge");
        const editorPane = document.getElementById("editor-pane");
        const dropOverlay = document.getElementById("drop-overlay");

        const workspace = document.getElementById("studio-workspace");
        const btnTabEdit = document.getElementById("btn-tab-edit");
        const btnTabPreview = document.getElementById("btn-tab-preview");

        const btnViewPc = document.getElementById("btn-view-pc");
        const btnViewMobile = document.getElementById("btn-view-mobile");
        const btnThemeDark = document.getElementById("btn-theme-dark");
        const btnThemeLight = document.getElementById("btn-theme-light");
        const previewStage = document.getElementById("preview-stage");
        const previewShell = document.getElementById("preview-shell");
        const previewFrame = document.getElementById("preview-frame");

        const btnDownloadHtml = document.getElementById("btn-download-html");
        const btnDesktopPdf = document.getElementById("btn-desktop-pdf");
        const btnMobilePdf = document.getElementById("btn-mobile-pdf");
        const studioToast = document.getElementById("studio-toast");
        const plaintextWarning = document.getElementById("plaintext-warning");
        const plaintextWarningText = document.getElementById("plaintext-warning-text");
        const btnDismissWarning = document.getElementById("btn-dismiss-warning");
        const turnstileContainer = document.getElementById("turnstile-container");

        const savedDraft = readStorage(STORAGE_KEYS.draft, null);
        const isFirstVisitSample = savedDraft === null;
        const state = {
            markdown: savedDraft !== null ? savedDraft : (window.MATHMD_SAMPLE || ""),
            customTitle: readStorage(STORAGE_KEYS.title, ""),
            uploadedFilename: "",
            theme: readStorage(STORAGE_KEYS.theme, "dark") === "light" ? "light" : "dark",
            viewport: readStorage(STORAGE_KEYS.viewport, "pc") === "mobile" ? "mobile" : "pc",
            mobileTab: isFirstVisitSample ? "preview" : "edit",
            lastResult: null,
            previewReady: false,
            queuedPayload: null,
            exportingPdf: false,
            warningDismissed: false
        };

        let toastTimer = null;
        function showToast(message, variant = "info", durationMs = 3600) {
            if (!studioToast) return;
            clearTimeout(toastTimer);
            studioToast.textContent = message;
            studioToast.classList.remove("is-success", "is-warn");
            if (variant === "success") studioToast.classList.add("is-success");
            if (variant === "warn") studioToast.classList.add("is-warn");
            studioToast.hidden = false;
            toastTimer = setTimeout(() => {
                studioToast.hidden = true;
            }, durationMs);
        }

        mdEditor.value = state.markdown;
        docTitleInput.value = state.customTitle;

        function applyViewportUi() {
            const isMobile = state.viewport === "mobile";
            btnViewPc.classList.toggle("is-active", !isMobile);
            btnViewPc.setAttribute("aria-pressed", String(!isMobile));
            btnViewMobile.classList.toggle("is-active", isMobile);
            btnViewMobile.setAttribute("aria-pressed", String(isMobile));
            previewShell.classList.toggle("is-mobile", isMobile);
            previewStage.classList.toggle("is-mobile-stage", isMobile);
        }

        function applyThemeUi() {
            const isLight = state.theme === "light";
            btnThemeDark.classList.toggle("is-active", !isLight);
            btnThemeDark.setAttribute("aria-pressed", String(!isLight));
            btnThemeLight.classList.toggle("is-active", isLight);
            btnThemeLight.setAttribute("aria-pressed", String(isLight));
        }

        function applyMobileTabUi() {
            const isEdit = state.mobileTab === "edit";
            workspace.setAttribute("data-mobile-tab", state.mobileTab);
            btnTabEdit.classList.toggle("is-active", isEdit);
            btnTabEdit.setAttribute("aria-selected", String(isEdit));
            btnTabPreview.classList.toggle("is-active", !isEdit);
            btnTabPreview.setAttribute("aria-selected", String(!isEdit));
        }

        function updateStats(stats) {
            const wordWord = stats.words === 1 ? "word" : "words";
            const tableWord = stats.tableCount === 1 ? "table" : "tables";
            statsBadge.textContent = `${stats.words} ${wordWord} · ${stats.mathCount} math · ${stats.tableCount} ${tableWord}`;
        }

        function updatePlainTextWarning(warnings) {
            if (!plaintextWarning || !plaintextWarningText) return;
            const isSample = state.markdown.trim() === (window.MATHMD_SAMPLE || "").trim();
            if (warnings && warnings.likelyPlainText && !state.warningDismissed && !isSample) {
                plaintextWarningText.textContent = warnings.reason;
                plaintextWarning.hidden = false;
            } else {
                plaintextWarning.hidden = true;
            }
        }

        if (btnDismissWarning) {
            btnDismissWarning.addEventListener("click", () => {
                state.warningDismissed = true;
                if (plaintextWarning) plaintextWarning.hidden = true;
            });
        }

        function convertNow() {
            const result = window.MathMDConverter.convert(state.markdown, {
                customTitle: state.customTitle,
                uploadedFilename: state.uploadedFilename
            });
            state.lastResult = result;
            updateStats(result.stats);
            updatePlainTextWarning(result.warnings);
            return result;
        }

        window.addEventListener("message", (event) => {
            if (event.source !== previewFrame.contentWindow) return;
            if (!event.data || event.data.type !== "mathmd:ready") return;
            state.previewReady = true;
            if (state.queuedPayload && previewFrame.contentWindow) {
                previewFrame.contentWindow.postMessage(
                    { type: "mathmd:update", ...state.queuedPayload },
                    "*"
                );
                state.queuedPayload = null;
            }
        });

        function pushToPreview(result) {
            const payload = {
                title: result.title,
                bodyHtml: result.bodyHtml,
                theme: state.theme
            };

            if (!previewFrame.dataset.initialized) {
                previewFrame.dataset.initialized = "1";
                const baseHref = new URL("./", window.location.href).href;
                previewFrame.srcdoc = window.MathMDExporter.buildArchiveDocument({
                    title: payload.title,
                    bodyHtml: payload.bodyHtml,
                    theme: payload.theme,
                    assetMode: "local",
                    baseHref
                });
                return;
            }

            if (state.previewReady && previewFrame.contentWindow) {
                previewFrame.contentWindow.postMessage(
                    { type: "mathmd:update", ...payload },
                    "*"
                );
            } else {
                state.queuedPayload = payload;
            }
        }

        function refreshPreview() {
            const result = convertNow();
            pushToPreview(result);
        }

        let debounceTimer = null;
        function scheduleRefresh() {
            clearTimeout(debounceTimer);
            const delay = state.markdown.length > 20000 ? 320 : 150;
            debounceTimer = setTimeout(refreshPreview, delay);
        }

        function shouldConvertRichHtml(html, plain) {
            if (!html || typeof window.MathMDConverter.htmlToMarkdown !== "function") return false;
            const looksRich = /katex|annotation[^>]+x-tex|data-math|data-tex|mjx-container|<table\b|<h[1-4]\b|<strong\b|<pre\b/i.test(html);
            if (!looksRich) return false;
            // If clipboard plain text already looks like valid Markdown, keep plain text as-is
            const plainIsMarkdown = /\$\$|\\\[|\\\(|^\s*#{1,6}\s+\S|\*\*[^*\n]+\*\*/m.test(plain || "");
            return !plainIsMarkdown;
        }

        mdEditor.addEventListener("paste", (e) => {
            const cd = e.clipboardData;
            if (!cd) return;
            const html = cd.getData("text/html") || "";
            const plain = cd.getData("text/plain") || "";
            if (!shouldConvertRichHtml(html, plain)) {
                state.warningDismissed = false;
                return;
            }
            const converted = window.MathMDConverter.htmlToMarkdown(html);
            if (!converted || converted.length < 4) return;

            e.preventDefault();
            const start = mdEditor.selectionStart;
            const end = mdEditor.selectionEnd;
            const before = mdEditor.value.slice(0, start);
            const after = mdEditor.value.slice(end);
            mdEditor.value = before + converted + after;
            const nextPos = start + converted.length;
            mdEditor.setSelectionRange(nextPos, nextPos);
            state.markdown = mdEditor.value;
            state.warningDismissed = false;
            writeStorage(STORAGE_KEYS.draft, state.markdown);
            refreshPreview();
            showToast("Converted rich AI paste to Markdown!", "success", 2400);
        });

        mdEditor.addEventListener("input", () => {
            state.markdown = mdEditor.value;
            writeStorage(STORAGE_KEYS.draft, state.markdown);
            scheduleRefresh();
        });

        docTitleInput.addEventListener("input", () => {
            state.customTitle = docTitleInput.value;
            writeStorage(STORAGE_KEYS.title, state.customTitle);
            scheduleRefresh();
        });

        btnViewPc.addEventListener("click", () => {
            state.viewport = "pc";
            writeStorage(STORAGE_KEYS.viewport, state.viewport);
            applyViewportUi();
        });

        btnViewMobile.addEventListener("click", () => {
            state.viewport = "mobile";
            writeStorage(STORAGE_KEYS.viewport, state.viewport);
            applyViewportUi();
        });

        btnThemeDark.addEventListener("click", () => {
            state.theme = "dark";
            writeStorage(STORAGE_KEYS.theme, state.theme);
            applyThemeUi();
            refreshPreview();
        });

        btnThemeLight.addEventListener("click", () => {
            state.theme = "light";
            writeStorage(STORAGE_KEYS.theme, state.theme);
            applyThemeUi();
            refreshPreview();
        });

        btnTabEdit.addEventListener("click", () => {
            state.mobileTab = "edit";
            applyMobileTabUi();
        });

        btnTabPreview.addEventListener("click", () => {
            state.mobileTab = "preview";
            applyMobileTabUi();
            refreshPreview();
        });

        async function loadFileObject(file) {
            if (!file) return;
            const text = await file.text();
            state.markdown = text;
            state.uploadedFilename = file.name;
            state.warningDismissed = false;
            mdEditor.value = text;
            writeStorage(STORAGE_KEYS.draft, state.markdown);
            refreshPreview();
        }

        btnUpload.addEventListener("click", () => fileInput.click());
        fileInput.addEventListener("change", () => {
            if (fileInput.files && fileInput.files[0]) {
                loadFileObject(fileInput.files[0]);
                fileInput.value = "";
            }
        });

        let dragDepth = 0;
        editorPane.addEventListener("dragenter", (e) => {
            e.preventDefault();
            dragDepth += 1;
            dropOverlay.hidden = false;
        });
        editorPane.addEventListener("dragover", (e) => {
            e.preventDefault();
        });
        editorPane.addEventListener("dragleave", () => {
            dragDepth = Math.max(0, dragDepth - 1);
            if (dragDepth === 0) dropOverlay.hidden = true;
        });
        editorPane.addEventListener("drop", (e) => {
            e.preventDefault();
            dragDepth = 0;
            dropOverlay.hidden = true;
            const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
            if (file) loadFileObject(file);
        });

        function hasUnsavedCustomNotes() {
            const current = state.markdown.trim();
            if (!current) return false;
            const sample = (window.MATHMD_SAMPLE || "").trim();
            return current !== sample;
        }

        if (btnPaste) {
            btnPaste.addEventListener("click", async () => {
                if (!navigator.clipboard) {
                    mdEditor.focus();
                    showToast("Tap inside the editor and press Paste.", "warn");
                    return;
                }
                try {
                    let clipText = "";
                    let clipHtml = "";
                    if (typeof navigator.clipboard.read === "function") {
                        try {
                            const items = await navigator.clipboard.read();
                            for (const item of items) {
                                if (!clipHtml && item.types.includes("text/html")) {
                                    clipHtml = await (await item.getType("text/html")).text();
                                }
                                if (!clipText && item.types.includes("text/plain")) {
                                    clipText = await (await item.getType("text/plain")).text();
                                }
                            }
                        } catch (_) {
                            // Fall back to readText below
                        }
                    }
                    if (!clipText && typeof navigator.clipboard.readText === "function") {
                        clipText = await navigator.clipboard.readText();
                    }

                    let finalMd = clipText;
                    let convertedFromHtml = false;
                    if (shouldConvertRichHtml(clipHtml, clipText)) {
                        const md = window.MathMDConverter.htmlToMarkdown(clipHtml);
                        if (md && md.length >= 4) {
                            finalMd = md;
                            convertedFromHtml = true;
                        }
                    }

                    if (!finalMd || !finalMd.trim()) {
                        showToast("Clipboard is empty.", "warn");
                        return;
                    }
                    if (hasUnsavedCustomNotes() && !window.confirm("Replace your current notes with clipboard content?")) {
                        return;
                    }
                    state.markdown = finalMd;
                    state.uploadedFilename = "";
                    state.warningDismissed = false;
                    mdEditor.value = finalMd;
                    writeStorage(STORAGE_KEYS.draft, state.markdown);
                    refreshPreview();
                    showToast(
                        convertedFromHtml ? "Pasted & converted rich AI chat to Markdown!" : "Pasted from clipboard!",
                        "success",
                        2400
                    );
                } catch (_) {
                    mdEditor.focus();
                    showToast("Browser blocked clipboard read — tap editor and paste manually.", "warn");
                }
            });
        }

        btnSample.addEventListener("click", () => {
            if (hasUnsavedCustomNotes() && !window.confirm("Replace your current notes with the sample note?")) {
                return;
            }
            state.markdown = window.MATHMD_SAMPLE || "";
            state.uploadedFilename = "";
            state.customTitle = "";
            mdEditor.value = state.markdown;
            docTitleInput.value = "";
            writeStorage(STORAGE_KEYS.draft, state.markdown);
            writeStorage(STORAGE_KEYS.title, "");
            refreshPreview();
        });

        btnClear.addEventListener("click", () => {
            if (hasUnsavedCustomNotes() && !window.confirm("Clear your current notes? This cannot be undone.")) {
                return;
            }
            state.markdown = "";
            state.uploadedFilename = "";
            state.customTitle = "";
            mdEditor.value = "";
            docTitleInput.value = "";
            writeStorage(STORAGE_KEYS.draft, "");
            writeStorage(STORAGE_KEYS.title, "");
            refreshPreview();
            mdEditor.focus();
        });

        btnDownloadHtml.addEventListener("click", () => {
            const result = convertNow();
            window.MathMDExporter.downloadHtmlFile({
                title: result.title,
                bodyHtml: result.bodyHtml,
                theme: state.theme
            });
        });

        async function sleepWithCountdown(activeBtn, totalSeconds) {
            for (let rem = totalSeconds; rem > 0; rem -= 1) {
                activeBtn.innerHTML = `<span class="btn-spinner" aria-hidden="true"></span><span>Wait ${rem}s...</span>`;
                await new Promise((resolve) => setTimeout(resolve, 1000));
            }
        }

        let turnstileScriptPromise = null;
        let turnstileWidgetId = null;

        function loadTurnstileScript() {
            if (window.turnstile) return Promise.resolve(window.turnstile);
            if (turnstileScriptPromise) return turnstileScriptPromise;
            turnstileScriptPromise = new Promise((resolve, reject) => {
                const s = document.createElement("script");
                s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
                s.async = true;
                s.defer = true;
                s.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error("Turnstile failed to initialize")));
                s.onerror = () => reject(new Error("Failed to load Cloudflare Turnstile"));
                document.head.appendChild(s);
            });
            return turnstileScriptPromise;
        }

        async function getTurnstileToken() {
            const siteKey = (window.MathMDExporter && window.MathMDExporter.TURNSTILE_SITE_KEY) || "";
            if (!siteKey) return "";
            const ts = await loadTurnstileScript();
            if (!turnstileContainer) return "";
            turnstileContainer.hidden = false;

            return new Promise((resolve, reject) => {
                let settled = false;
                const finish = (err, token) => {
                    if (settled) return;
                    settled = true;
                    turnstileContainer.hidden = true;
                    if (err) reject(err);
                    else resolve(token);
                };
                const timer = setTimeout(() => finish(new Error("Turnstile verification timed out")), 15000);

                if (turnstileWidgetId !== null) {
                    try { ts.remove(turnstileWidgetId); } catch (_) {}
                    turnstileWidgetId = null;
                }
                turnstileContainer.innerHTML = "";
                turnstileWidgetId = ts.render(turnstileContainer, {
                    sitekey: siteKey,
                    theme: state.theme === "light" ? "light" : "dark",
                    execution: "execute",
                    appearance: "interaction-only",
                    callback: (token) => {
                        clearTimeout(timer);
                        finish(null, token);
                    },
                    "error-callback": () => {
                        clearTimeout(timer);
                        finish(new Error("Turnstile verification failed"));
                    },
                    "expired-callback": () => {
                        clearTimeout(timer);
                        finish(new Error("Turnstile token expired"));
                    }
                });
                ts.execute(turnstileWidgetId);
            });
        }

        async function exportPdfNow(mode) {
            if (state.exportingPdf) return;
            const result = convertNow();
            const activeBtn = mode === "mobile" ? btnMobilePdf : btnDesktopPdf;
            const originalHtml = activeBtn.innerHTML;
            const pdfPayload = {
                title: result.title,
                bodyHtml: result.bodyHtml,
                theme: state.theme,
                mode
            };

            state.exportingPdf = true;
            btnDesktopPdf.disabled = true;
            btnMobilePdf.disabled = true;
            activeBtn.classList.add("is-loading");
            activeBtn.innerHTML = `<span class="btn-spinner" aria-hidden="true"></span><span>Generating...</span>`;

            try {
                const attemptCloud = async () => {
                    const turnstileToken = await getTurnstileToken();
                    await window.MathMDExporter.downloadPdfViaCloud({
                        ...pdfPayload,
                        turnstileToken
                    });
                };

                try {
                    await attemptCloud();
                } catch (firstErr) {
                    if (firstErr && firstErr.status === 429 && !firstErr.isDailyLimit) {
                        const baseWait = Number(firstErr.retryAfter) || 14;
                        const jitter = Math.floor(Math.random() * 4);
                        const waitSec = Math.min(22, Math.max(12, baseWait + jitter));
                        showToast(
                            `Cloud PDF cooling down (free limit) — retrying in ${waitSec}s...`,
                            "warn",
                            (waitSec + 2) * 1000
                        );
                        await sleepWithCountdown(activeBtn, waitSec);
                        activeBtn.innerHTML = `<span class="btn-spinner" aria-hidden="true"></span><span>Generating...</span>`;
                        await attemptCloud();
                    } else {
                        throw firstErr;
                    }
                }
                showToast(
                    mode === "mobile" ? "Mobile PDF downloaded!" : "Desktop A4 PDF downloaded!",
                    "success"
                );
            } catch (err) {
                const msg = err && err.status === 429
                    ? "Daily cloud PDF limit reached — opening browser Print instead."
                    : err && err.status === 403
                        ? "Bot verification failed — opening browser Print instead."
                        : "Cloud PDF unavailable — opening browser Print instead.";
                showToast(msg, "warn", 4500);
                window.MathMDExporter.printPdf(pdfPayload);
            } finally {
                activeBtn.innerHTML = originalHtml;
                activeBtn.classList.remove("is-loading");
                btnDesktopPdf.disabled = false;
                btnMobilePdf.disabled = false;
                state.exportingPdf = false;
            }
        }

        btnDesktopPdf.addEventListener("click", () => exportPdfNow("desktop"));
        btnMobilePdf.addEventListener("click", () => exportPdfNow("mobile"));
        document.addEventListener("keydown", (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
                e.preventDefault();
                const result = convertNow();
                window.MathMDExporter.downloadHtmlFile({
                    title: result.title,
                    bodyHtml: result.bodyHtml,
                    theme: state.theme
                });
            }
        });

        applyViewportUi();
        applyThemeUi();
        applyMobileTabUi();
        refreshPreview();
    });
})();
