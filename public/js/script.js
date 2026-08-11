document.addEventListener('DOMContentLoaded', () => {
    const searchForm = document.getElementById('search-form');
    const searchInput = document.getElementById('search-input');
    const pills = document.querySelectorAll('.pill');
    
    const dashboard = document.getElementById('ai-dashboard-overlay');
    const closeBtn = document.getElementById('close-dashboard');
    
    const stateLoading = document.getElementById('loading-state');
    const stateError = document.getElementById('error-state');
    const stateSuccess = document.getElementById('success-state');
    
    const errorMsg = document.getElementById('error-message');
    const retryBtn = document.getElementById('retry-btn');
    
    let currentQuery = '';

    searchForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const query = searchInput.value.trim();
        if (query) fetchDestinationInfo(query);
    });

    pills.forEach(pill => {
        pill.addEventListener('click', () => {
            const query = pill.getAttribute('data-query');
            searchInput.value = query;
            fetchDestinationInfo(query);
        });
    });

    closeBtn.addEventListener('click', () => {
        dashboard.classList.add('hidden');
    });

    retryBtn.addEventListener('click', () => {
        if (currentQuery) fetchDestinationInfo(currentQuery);
    });

    async function fetchDestinationInfo(query) {
        currentQuery = query;
        
        dashboard.classList.remove('hidden');
        stateLoading.classList.remove('hidden');
        stateError.classList.add('hidden');
        stateSuccess.classList.add('hidden');

        try {
            const response = await fetch('http://localhost:3000/api/explore', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ query: query })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Failed to fetch data');
            }

            if (data.error) {
                throw new Error(data.error); // Handle polite refusal
            }

            renderSuccess(data);

        } catch (error) {
            console.error('API Error:', error);
            if (error instanceof TypeError && error.message.includes('fetch')) {
                errorMsg.textContent = 'تعذر الاتصال بالخادم. يرجى التأكد من تشغيل المشروع عبر ملف START.bat وأن النافذة السوداء لا تزال مفتوحة.';
            } else {
                errorMsg.textContent = error.message;
            }
            stateLoading.classList.add('hidden');
            stateError.classList.remove('hidden');
        }
    }

    function renderSuccess(data) {
        const titleParts = data.title.split('|').map(s => s.trim());
        document.getElementById('ai-title-ar').textContent = titleParts[0] || data.title;
        document.getElementById('ai-title-en').textContent = titleParts[1] || '';

        const overviewParts = data.overview.split(/\n?---\n?/);
        document.getElementById('ai-overview-ar').innerHTML = formatLines(overviewParts[0] || data.overview);
        document.getElementById('ai-overview-en').innerHTML = formatLines(overviewParts[1] || '');

        const landmarksContainer = document.getElementById('ai-landmarks');
        landmarksContainer.innerHTML = '';
        data.landmarks.forEach(item => {
            landmarksContainer.appendChild(createItemCard(item, '🏛️'));
        });

        const tipsContainer = document.getElementById('ai-tips');
        tipsContainer.innerHTML = '';
        data.tips.forEach(item => {
            tipsContainer.appendChild(createItemCard(item, '💡'));
        });

        // Render Suggestions
        const suggestionsContainer = document.getElementById('ai-suggestions');
        if (suggestionsContainer) {
            suggestionsContainer.innerHTML = '';
            if (data.suggestions && data.suggestions.length > 0) {
                data.suggestions.forEach(sug => {
                    const btn = document.createElement('button');
                    btn.className = 'suggestion-pill';
                    btn.textContent = sug;
                    btn.addEventListener('click', () => {
                        searchInput.value = sug;
                        fetchDestinationInfo(sug);
                    });
                    suggestionsContainer.appendChild(btn);
                });
                document.getElementById('suggestions-wrapper').classList.remove('hidden');
            } else {
                document.getElementById('suggestions-wrapper').classList.add('hidden');
            }
        }

        stateLoading.classList.add('hidden');
        stateSuccess.classList.remove('hidden');
    }

    function formatLines(text) {
        return text.split('\n').map(line => line.trim() ? `<p>`+line+`</p>` : '<br>').join('');
    }

    function createItemCard(rawString, defaultEmoji) {
        const emojiMatch = rawString.match(/^([\uD800-\uDBFF][\uDC00-\uDFFF]|\p{Emoji_Presentation}|\p{Emoji}\uFE0F)\s*/u);
        const icon = emojiMatch ? emojiMatch[0].trim() : defaultEmoji;
        const text = rawString.replace(/^([\uD800-\uDBFF][\uDC00-\uDFFF]|\p{Emoji_Presentation}|\p{Emoji}\uFE0F)\s*/u, '').trim();

        const pipeParts = text.split('|');
        const arFull = (pipeParts[0] || '').trim();
        const enFull = (pipeParts[1] || '').trim();

        const splitAr = splitNameDesc(arFull);
        const splitEn = splitNameDesc(enFull);

        const card = document.createElement('div');
        card.className = 'item-card';

        let html = `<div class="item-icon">`+icon+`</div>`;
        html += `<h4 class="item-title-ar" dir="rtl">`+splitAr.name+`</h4>`;
        if (splitEn.name) html += `<p class="item-title-en" dir="ltr">`+splitEn.name+`</p>`;
        
        if (splitAr.desc) html += `<p class="item-desc-ar" dir="rtl">`+splitAr.desc+`</p>`;
        if (splitEn.desc && splitEn.desc !== splitAr.desc) html += `<p class="item-desc-en" dir="ltr">`+splitEn.desc+`</p>`;

        card.innerHTML = html;
        return card;
    }

    function splitNameDesc(str) {
        const match = str.match(/\s[–\-:]\s|:/);
        if (match) {
            const idx = match.index;
            return {
                name: str.slice(0, idx).trim(),
                desc: str.slice(idx + match[0].length).trim()
            };
        }
        return { name: str, desc: '' };
    }
});
