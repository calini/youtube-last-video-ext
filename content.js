// ==UserScript==
// @name         YouTube History - Get Most Recent Non-Short
// @namespace    http://tampermonkey.net/
// @version      2.1
// @description  Gets the most recent non-Short video from YouTube Watch History, with a toolbar button
// @match        https://www.youtube.com/*
// @grant        GM_info
// @run-at       document-idle
// ==/UserScript==

(function () {
    'use strict';

    console.log('[History] script loaded');

    // ─── Core logic ────────────────────────────────────────────────────────────

    // On /feed/history, videos are yt-lockup-view-model > a[href*="/watch?v="]
    function getMostRecentNonShort() {
        const link = document.querySelector('yt-lockup-view-model a[href*="/watch?v="]');
        if (!link) return null;
        return { watchUrl: 'https://www.youtube.com' + link.getAttribute('href') };
    }

    function waitForItems(callback, maxWaitMs = 10000) {
        const interval = 500;
        let elapsed = 0;
        const timer = setInterval(() => {
            const found = document.querySelector('yt-lockup-view-model a[href*="/watch?v="]');
            if (found) {
                clearInterval(timer);
                callback();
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

        btn.addEventListener('click', () => {
            if (!window.location.pathname.startsWith('/feed/history')) {
                sessionStorage.setItem('yt-history-auto-redirect', '1');
                window.location.href = '/feed/history';
                return;
            }
            const item = getMostRecentNonShort();
            if (item && item.watchUrl) {
                window.location.href = item.watchUrl;
            } else {
                waitForItems(() => {
                    const it = getMostRecentNonShort();
                    if (it && it.watchUrl) window.location.href = it.watchUrl;
                    else alert('[History] Could not find a non-Short video in your history.');
                });
            }
        });

        wrapper.appendChild(btn);
        return wrapper;
    }

    // ─── Injection ─────────────────────────────────────────────────────────────

    function injectButton() {
        if (document.getElementById('yt-history-shortcut-button')) return;

        const voiceBtn = document.querySelector('div#voice-search-button');
        if (!voiceBtn) {
            console.log('[History] voice button not found, skipping inject');
            return;
        }

        voiceBtn.insertAdjacentElement('afterend', createHistoryButton());
        console.log('[History] button injected:', document.getElementById('yt-history-shortcut-button'));
    }

    function waitForMasthead() {
        const interval = 300;
        const timer = setInterval(() => {
            const voiceBtn = document.querySelector('div#voice-search-button');
            console.log('[History] polling for masthead, found:', !!voiceBtn);
            if (voiceBtn) {
                clearInterval(timer);
                injectButton();

                new MutationObserver(() => {
                    if (!document.getElementById('yt-history-shortcut-button')) {
                        console.log('[History] button missing, re-injecting');
                        injectButton();
                    }
                }).observe(document.querySelector('div#center') ?? document.body, {
                    childList: true,
                    subtree: true,
                });
            }
        }, interval);
    }

    // ─── Auto-redirect on history page ─────────────────────────────────────────

    function maybeAutoRedirect() {
        if (!window.location.pathname.startsWith('/feed/history')) return;
        if (!sessionStorage.getItem('yt-history-auto-redirect')) return;
        sessionStorage.removeItem('yt-history-auto-redirect');

        const item = getMostRecentNonShort();
        if (item && item.watchUrl) {
            window.location.href = item.watchUrl;
        } else {
            waitForItems(() => {
                const it = getMostRecentNonShort();
                if (it && it.watchUrl) window.location.href = it.watchUrl;
                else console.warn('[History] Could not find a non-Short video in your history.');
            });
        }
    }

    waitForMasthead();
    maybeAutoRedirect();

    // YouTube SPA: re-check on every client-side navigation
    document.addEventListener('yt-navigate-finish', maybeAutoRedirect);

})();