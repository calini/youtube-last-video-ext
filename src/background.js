chrome.action.onClicked.addListener(async (tab) => {
    try {
        const resp = await fetch('https://www.youtube.com/feed/history', { credentials: 'include' });
        const html = await resp.text();
        const match = html.match(/var ytInitialData\s*=\s*(\{[\s\S]+?\});\s*<\/script>/);
        if (match) {
            const data = JSON.parse(match[1]);
            const vidMatch = JSON.stringify(data).match(/"videoId":"([a-zA-Z0-9_-]{11})"/);
            if (vidMatch) {
                chrome.tabs.update(tab.id, { url: `https://www.youtube.com/watch?v=${vidMatch[1]}` });
                return;
            }
        }
    } catch (e) {
        console.warn('[History] Background fetch failed:', e);
    }

    // Fallback: open history page
    chrome.tabs.update(tab.id, { url: 'https://www.youtube.com/feed/history' });
});
