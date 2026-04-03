/* ==========================================================================
   YT Transcript — Client-side logic
   No frameworks, no dependencies.
   ========================================================================== */

(function () {
    'use strict';

    // ── DOM refs ───────────────────────────────────────────────────────────
    const $ = (sel) => document.querySelector(sel);
    const urlInput      = $('#url-input');
    const langInput     = $('#lang-input');
    const formatSelect  = $('#format-select');
    const btnFetch      = $('#btn-fetch');
    const btnLanguages  = $('#btn-languages');
    const btnCopy       = $('#btn-copy');
    const btnDownload   = $('#btn-download');
    const themeToggle   = $('#theme-toggle');
    const statusBar     = $('#status-bar');
    const langBadges    = $('#lang-badges');
    const resultCard    = $('#result-card');
    const transcriptOut = $('#transcript-output');
    const wordCount     = $('#word-count');

    // ── Theme toggle ───────────────────────────────────────────────────────
    function applyTheme(theme) {
        document.documentElement.setAttribute('data-theme', theme);
        localStorage.setItem('yt-transcript-theme', theme);
    }

    (function initTheme() {
        const saved = localStorage.getItem('yt-transcript-theme');
        if (saved) {
            applyTheme(saved);
        } else if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
            applyTheme('dark');
        }
    })();

    themeToggle.addEventListener('click', () => {
        const current = document.documentElement.getAttribute('data-theme');
        applyTheme(current === 'dark' ? 'light' : 'dark');
    });

    // ── Status helpers ─────────────────────────────────────────────────────
    function showStatus(message, type) {
        statusBar.textContent = message;
        statusBar.className = 'status-bar is-' + type;
        statusBar.hidden = false;
    }

    function hideStatus() {
        statusBar.hidden = true;
    }

    // ── Button loading state ───────────────────────────────────────────────
    function setLoading(btn, loading) {
        btn.classList.toggle('is-loading', loading);
        btn.disabled = loading;
    }

    // ── Fetch transcript ───────────────────────────────────────────────────
    async function fetchTranscript() {
        const url = urlInput.value.trim();
        if (!url) {
            showStatus('Please enter a YouTube URL or video ID.', 'error');
            urlInput.focus();
            return;
        }

        hideStatus();
        setLoading(btnFetch, true);
        resultCard.hidden = true;

        try {
            const resp = await fetch('/api/transcript', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    url: url,
                    lang: langInput.value.trim(),
                    format: formatSelect.value,
                }),
            });

            const data = await resp.json();

            if (!resp.ok) {
                showStatus(data.error || 'Something went wrong.', 'error');
                return;
            }

            transcriptOut.value = data.transcript;
            wordCount.textContent = data.word_count.toLocaleString() + ' words';
            resultCard.hidden = false;
            showStatus(
                `Transcript fetched — ${data.language.toUpperCase()}, ${data.format.toUpperCase()} format.`,
                'success'
            );
            transcriptOut.scrollTop = 0;
        } catch (err) {
            showStatus('Network error — is the server running?', 'error');
        } finally {
            setLoading(btnFetch, false);
        }
    }

    // ── Check available languages ──────────────────────────────────────────
    async function fetchLanguages() {
        const url = urlInput.value.trim();
        if (!url) {
            showStatus('Please enter a YouTube URL or video ID first.', 'error');
            urlInput.focus();
            return;
        }

        hideStatus();
        setLoading(btnLanguages, true);
        langBadges.hidden = true;
        langBadges.innerHTML = '';

        try {
            const resp = await fetch('/api/languages', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ url: url }),
            });

            const data = await resp.json();

            if (!resp.ok) {
                showStatus(data.error || 'Could not fetch languages.', 'error');
                return;
            }

            if (data.languages.length === 0) {
                showStatus('No transcripts available for this video.', 'info');
                return;
            }

            data.languages.forEach((lang) => {
                const badge = document.createElement('button');
                badge.type = 'button';
                badge.className = 'lang-badge';
                badge.innerHTML =
                    lang.name +
                    ' <span class="badge-tag">' + lang.code + (lang.is_generated ? ' · auto' : '') + '</span>';
                badge.addEventListener('click', () => {
                    langInput.value = lang.code;
                    showStatus(`Language set to ${lang.name} (${lang.code}).`, 'info');
                });
                langBadges.appendChild(badge);
            });

            langBadges.hidden = false;
            showStatus(data.languages.length + ' language(s) found. Click one to select it.', 'info');
        } catch (err) {
            showStatus('Network error — is the server running?', 'error');
        } finally {
            setLoading(btnLanguages, false);
        }
    }

    // ── Copy transcript ────────────────────────────────────────────────────
    async function copyTranscript() {
        const text = transcriptOut.value;
        if (!text) return;

        try {
            await navigator.clipboard.writeText(text);
            btnCopy.classList.add('btn-flash');
            const origLabel = btnCopy.textContent;
            btnCopy.textContent = 'Copied!';
            setTimeout(() => {
                btnCopy.classList.remove('btn-flash');
                btnCopy.textContent = origLabel;
            }, 1500);
        } catch {
            // Fallback: select the textarea
            transcriptOut.select();
            document.execCommand('copy');
            showStatus('Transcript copied to clipboard.', 'success');
        }
    }

    // ── Download transcript ────────────────────────────────────────────────
    function downloadTranscript() {
        const text = transcriptOut.value;
        if (!text) return;

        const fmt = formatSelect.value;
        const ext = fmt === 'srt' ? '.srt' : '.txt';
        const mime = fmt === 'srt' ? 'application/x-subrip' : 'text/plain';
        const filename = 'transcript' + ext;

        const blob = new Blob([text], { type: mime + ';charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    // ── Event listeners ────────────────────────────────────────────────────
    btnFetch.addEventListener('click', fetchTranscript);
    btnLanguages.addEventListener('click', fetchLanguages);
    btnCopy.addEventListener('click', copyTranscript);
    btnDownload.addEventListener('click', downloadTranscript);

    // Enter key in URL input → fetch transcript
    urlInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            fetchTranscript();
        }
    });

    // Enter key in language input → fetch transcript
    langInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            fetchTranscript();
        }
    });
})();
