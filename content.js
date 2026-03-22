(function () {
    'use strict';

    // ─── Core logic ────────────────────────────────────────────────────────────

    // Fast path: fetch /feed/history and extract first video from ytInitialData
    async function fetchMostRecentVideo() {
        const resp = await fetch('/feed/history');
        const html = await resp.text();
        const match = html.match(/var ytInitialData\s*=\s*(\{[\s\S]+?\});\s*<\/script>/);
        if (!match) return null;
        const data = JSON.parse(match[1]);
        const str = JSON.stringify(data);
        const vidMatch = str.match(/"videoId":"([a-zA-Z0-9_-]{11})"/);
        return vidMatch ? `https://www.youtube.com/watch?v=${vidMatch[1]}` : null;
    }

    // Fallback: read from the already-rendered history page DOM
    function getMostRecentFromDom() {
        const link = document.querySelector('yt-lockup-view-model a[href*="/watch?v="]');
        return link ? 'https://www.youtube.com' + link.getAttribute('href') : null;
    }

    function waitForDomItems(callback, maxWaitMs = 10000) {
        const interval = 500;
        let elapsed = 0;
        const timer = setInterval(() => {
            const url = getMostRecentFromDom();
            if (url) {
                clearInterval(timer);
                callback(url);
            } else {
                elapsed += interval;
                if (elapsed >= maxWaitMs) {
                    clearInterval(timer);
                    console.warn('[History] Timed out waiting for history items.');
                }
            }
        }, interval);
    }

    // ─── Button construction (no innerHTML - Trusted Types safe) ───────────────

    const HISTORY_ICON_PATH =
        'M8.76 1.487a11 11 0 11-7.54 12.706 1 1 0 011.96-.4 9 9 0 0014.254 5.38A9 9 0 0016.79 4.38 ' +
        '9 9 0 004.518 7H7a1 1 0 010 2H1V3a1 1 0 012 0v2.678a11 11 0 015.76-4.192Z' +
        'M12 6a1 1 0 00-1 1v5.58l.504.288 3.5 2a1 1 0 10.992-1.736L13 11.42V7a1 1 0 00-1-1Z';

    function createHistoryButton() {
        const wrapper = document.createElement('div');
        wrapper.id = 'yt-history-shortcut-button';
        wrapper.className = 'style-scope ytd-masthead';
        wrapper.style.marginLeft = '12px';
        wrapper.style.backgroundColor = 'rgba(255, 255, 255, 0.1)';
        wrapper.style.borderRadius = '50%';

        const btn = document.createElement('button');
        btn.setAttribute('aria-label', 'Go to most recent video in Watch History');
        btn.setAttribute('aria-disabled', 'false');
        btn.className = [
            'yt-spec-button-shape-next',
            'yt-spec-button-shape-next--text',
            'yt-spec-button-shape-next--overlay',
            'yt-spec-button-shape-next--size-m',
            'yt-spec-button-shape-next--icon-only-default',
            'yt-spec-button-shape-next--enable-backdrop-filter-experiment',
        ].join(' ');

        const iconDiv = document.createElement('div');
        iconDiv.className = 'yt-spec-button-shape-next__icon';

        const span1 = document.createElement('span');
        span1.className = 'ytIconWrapperHost';

        const span2 = document.createElement('span');
        span2.className = 'yt-icon-shape ytSpecIconShapeHost';

        const innerDiv = document.createElement('div');

        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('width', '24');
        svg.setAttribute('height', '24');
        svg.setAttribute('focusable', 'false');
        svg.style.cssText = 'pointer-events:none;display:block;width:100%;height:100%';

        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', HISTORY_ICON_PATH);
        path.setAttribute('fill', 'currentColor');

        svg.appendChild(path);
        innerDiv.appendChild(svg);
        span2.appendChild(innerDiv);
        span1.appendChild(span2);
        iconDiv.appendChild(span1);
        btn.appendChild(iconDiv);

        const touch = document.createElement('yt-touch-feedback-shape');
        touch.className = 'yt-spec-touch-feedback-shape yt-spec-touch-feedback-shape--overlay-touch-response';
        const stroke = document.createElement('div');
        stroke.className = 'yt-spec-touch-feedback-shape__stroke';
        const fill = document.createElement('div');
        fill.className = 'yt-spec-touch-feedback-shape__fill';
        touch.appendChild(stroke);
        touch.appendChild(fill);
        btn.appendChild(touch);

        btn.addEventListener('click', async () => {
            // Already on history page — read from DOM directly
            if (window.location.pathname.startsWith('/feed/history')) {
                const url = getMostRecentFromDom();
                if (url) { window.location.href = url; return; }
                waitForDomItems(url => { window.location.href = url; });
                return;
            }

            // Fast path: fetch history in background, navigate straight to video
            try {
                const url = await fetchMostRecentVideo();
                if (url) { window.location.href = url; return; }
            } catch (e) {
                console.warn('[History] Background fetch failed, falling back:', e);
            }

            // Fallback: navigate to history page and redirect from there
            sessionStorage.setItem('yt-history-auto-redirect', '1');
            window.location.href = '/feed/history';
        });

        wrapper.appendChild(btn);

        const tooltip = document.createElement('tp-yt-paper-tooltip');
        tooltip.setAttribute('offset', '8');
        tooltip.setAttribute('role', 'tooltip');
        tooltip.setAttribute('tabindex', '-1');
        tooltip.setAttribute('aria-label', 'tooltip');
        tooltip.setAttribute('for', 'yt-history-shortcut-button');
        tooltip.textContent = 'Go to your last watched video';

        const fragment = document.createDocumentFragment();
        fragment.appendChild(wrapper);
        fragment.appendChild(tooltip);
        return fragment;
    }

    // ─── Injection ─────────────────────────────────────────────────────────────

    function injectButton() {
        if (document.getElementById('yt-history-shortcut-button')) return;

        const voiceBtn = document.querySelector('div#voice-search-button');
        if (!voiceBtn) return;

        voiceBtn.after(createHistoryButton());
    }

    function waitForMasthead() {
        const interval = 300;
        const timer = setInterval(() => {
            const voiceBtn = document.querySelector('div#voice-search-button');
            if (voiceBtn) {
                clearInterval(timer);
                injectButton();

                new MutationObserver(() => {
                    if (!document.getElementById('yt-history-shortcut-button')) {
                        injectButton();
                    }
                }).observe(document.querySelector('div#center') ?? document.body, {
                    childList: true,
                    subtree: true,
                });
            }
        }, interval);
    }

    // ─── Fallback auto-redirect (if fetch failed and we landed on history) ──────

    function maybeAutoRedirect() {
        if (!window.location.pathname.startsWith('/feed/history')) return;
        if (!sessionStorage.getItem('yt-history-auto-redirect')) return;
        sessionStorage.removeItem('yt-history-auto-redirect');

        const url = getMostRecentFromDom();
        if (url) { window.location.href = url; return; }
        waitForDomItems(url => { window.location.href = url; });
    }

    waitForMasthead();
    maybeAutoRedirect();
    document.addEventListener('yt-navigate-finish', maybeAutoRedirect);

})();
