// BigQuery Release Notes Explorer Application Logic

// Application State
let releaseUpdates = [];
let filteredUpdates = [];
let activeTypeFilter = 'all';
let searchQuery = '';

// Tweet Composer State
let currentUpdate = null;
let currentTemplate = 'standard';
let activeHashtags = ['#BigQuery', '#GoogleCloud'];

// Elements
const refreshBtn = document.getElementById('refresh-btn');
const refreshIcon = document.getElementById('refresh-icon');
const searchInput = document.getElementById('search-input');
const clearSearchBtn = document.getElementById('clear-search-btn');
const typeFilters = document.getElementById('type-filters');
const notesContainer = document.getElementById('notes-container');
const resultsCount = document.getElementById('results-count');
const feedLoader = document.getElementById('feed-loader');
const errorContainer = document.getElementById('error-container');
const errorMessage = document.getElementById('error-message');
const retryBtn = document.getElementById('retry-btn');
const emptyContainer = document.getElementById('empty-container');

// Stats Elements
const statFeatures = document.getElementById('stat-features');
const statBreaking = document.getElementById('stat-breaking');
const statAnnouncements = document.getElementById('stat-announcements');
const statIssues = document.getElementById('stat-issues');

// Modal Elements
const tweetModal = document.getElementById('tweet-modal');
const tweetTextarea = document.getElementById('tweet-textarea');
const charCounter = document.getElementById('char-counter');
const progressCircle = document.getElementById('progress-circle');
const closeModalBtn = document.getElementById('close-modal-btn');
const cancelTweetBtn = document.getElementById('cancel-tweet-btn');
const copyTweetBtn = document.getElementById('copy-tweet-btn');
const publishTweetBtn = document.getElementById('publish-tweet-btn');
const hashtagTogglesContainer = document.getElementById('hashtag-toggles');
const templateChoicesContainer = document.getElementById('template-choices');

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
    fetchReleaseNotes();
    setupEventListeners();
});

// Setup Event Listeners
function setupEventListeners() {
    // Refresh Release Notes
    refreshBtn.addEventListener('click', () => fetchReleaseNotes(true));
    retryBtn.addEventListener('click', () => fetchReleaseNotes(true));

    // Search Filtering
    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value.toLowerCase().trim();
        clearSearchBtn.style.display = searchQuery ? 'block' : 'none';
        applyFilters();
    });

    // Clear Search Input
    clearSearchBtn.addEventListener('click', () => {
        searchInput.value = '';
        searchQuery = '';
        clearSearchBtn.style.display = 'none';
        applyFilters();
        searchInput.focus();
    });

    // Type Filter Pills
    typeFilters.addEventListener('click', (e) => {
        if (e.target.classList.contains('filter-pill')) {
            // Update active class
            document.querySelectorAll('.filter-pill').forEach(btn => btn.classList.remove('active'));
            e.target.classList.add('active');
            
            activeTypeFilter = e.target.dataset.type;
            applyFilters();
        }
    });

    // Close Modal Events
    closeModalBtn.addEventListener('click', closeTweetModal);
    cancelTweetBtn.addEventListener('click', closeTweetModal);
    
    // Close modal on outside click
    tweetModal.addEventListener('click', (e) => {
        if (e.target === tweetModal) {
            closeTweetModal();
        }
    });

    // Tweet text area direct input handler (re-calculates character limits)
    tweetTextarea.addEventListener('input', () => {
        updateCharCount(tweetTextarea.value.length);
    });

    // Copy Tweet
    copyTweetBtn.addEventListener('click', copyTweetToClipboard);

    // Publish Tweet
    publishTweetBtn.addEventListener('click', publishTweet);

    // Hashtag Toggles inside Modal
    hashtagTogglesContainer.addEventListener('click', (e) => {
        if (e.target.classList.contains('tag-toggle-btn')) {
            const tag = e.target.dataset.tag;
            e.target.classList.toggle('active');
            
            if (e.target.classList.contains('active')) {
                if (!activeHashtags.includes(tag)) activeHashtags.push(tag);
            } else {
                activeHashtags = activeHashtags.filter(t => t !== tag);
            }
            regenerateTweet();
        }
    });

    // Template Selector inside Modal
    templateChoicesContainer.addEventListener('click', (e) => {
        if (e.target.classList.contains('template-choice-btn')) {
            document.querySelectorAll('.template-choice-btn').forEach(btn => btn.classList.remove('active'));
            e.target.classList.add('active');
            
            currentTemplate = e.target.dataset.template;
            regenerateTweet();
        }
    });
}

// Fetch notes from Flask API
async function fetchReleaseNotes(forceRefresh = false) {
    showLoader();
    hideError();
    hideEmpty();
    
    const url = `/api/release-notes${forceRefresh ? '?refresh=true' : ''}`;
    
    // Animate Refresh icon
    refreshIcon.classList.add('fa-spin-fast');
    refreshBtn.disabled = true;
    
    try {
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const result = await response.json();
        if (result.success) {
            releaseUpdates = result.updates;
            updateStatsDashboard(releaseUpdates);
            applyFilters();
        } else {
            throw new Error(result.error || 'Failed to fetch release notes.');
        }
    } catch (err) {
        console.error('Error fetching release notes:', err);
        showError(err.message);
    } finally {
        hideLoader();
        // Delay stopping rotation slightly so the user feels the refresh action completing
        setTimeout(() => {
            refreshIcon.classList.remove('fa-spin-fast');
            refreshBtn.disabled = false;
        }, 600);
    }
}

// Update Dashboard Statistics Cards
function updateStatsDashboard(updates) {
    const stats = {
        Feature: 0,
        Breaking: 0,
        Announcement: 0,
        Issue: 0,
        Change: 0
    };
    
    updates.forEach(u => {
        if (stats[u.type] !== undefined) {
            stats[u.type]++;
        } else {
            // Group other categories or unknown into Issues/Changes
            stats.Issue++;
        }
    });
    
    statFeatures.textContent = stats.Feature;
    statBreaking.textContent = stats.Breaking;
    statAnnouncements.textContent = stats.Announcement;
    // Combine issue and changes stats
    statIssues.textContent = stats.Issue + stats.Change;
}

// Filter and Search notes
function applyFilters() {
    filteredUpdates = releaseUpdates.filter(note => {
        // 1. Type Filter
        const matchesType = activeTypeFilter === 'all' || note.type === activeTypeFilter;
        
        // 2. Keyword Search
        const searchStr = `${note.type} ${note.date} ${note.text}`.toLowerCase();
        const matchesSearch = !searchQuery || searchStr.includes(searchQuery);
        
        return matchesType && matchesSearch;
    });
    
    renderReleaseNotes();
}

// Render release note cards to DOM
function renderReleaseNotes() {
    notesContainer.innerHTML = '';
    
    if (filteredUpdates.length === 0) {
        showEmpty();
        resultsCount.textContent = 'Showing 0 updates';
        return;
    }
    
    hideEmpty();
    resultsCount.textContent = `Showing ${filteredUpdates.length} update${filteredUpdates.length > 1 ? 's' : ''}`;
    
    filteredUpdates.forEach(update => {
        const card = document.createElement('article');
        card.className = 'note-card';
        
        // Apply CSS variable for left indicator border color
        let typeColor = 'var(--color-default)';
        let badgeClass = 'badge-default';
        let badgeIcon = 'fa-solid fa-circle-info';
        
        if (update.type === 'Feature') {
            typeColor = 'var(--color-feature)';
            badgeClass = 'badge-feature';
            badgeIcon = 'fa-solid fa-star';
        } else if (update.type === 'Breaking') {
            typeColor = 'var(--color-breaking)';
            badgeClass = 'badge-breaking';
            badgeIcon = 'fa-solid fa-triangle-exclamation';
        } else if (update.type === 'Announcement') {
            typeColor = 'var(--color-announcement)';
            badgeClass = 'badge-announcement';
            badgeIcon = 'fa-solid fa-bullhorn';
        } else if (update.type === 'Issue') {
            typeColor = 'var(--color-issue)';
            badgeClass = 'badge-issue';
            badgeIcon = 'fa-solid fa-circle-xmark';
        } else if (update.type === 'Change') {
            typeColor = 'var(--color-change)';
            badgeClass = 'badge-change';
            badgeIcon = 'fa-solid fa-rotate';
        }
        
        card.style.setProperty('--type-color', typeColor);
        
        card.innerHTML = `
            <div class="note-header">
                <div class="note-meta">
                    <span class="badge ${badgeClass}">
                        <i class="${badgeIcon}"></i> ${update.type}
                    </span>
                    <span class="note-date">
                        <i class="fa-regular fa-calendar-days"></i> ${update.date}
                    </span>
                </div>
                <div class="note-actions">
                    <button class="card-action-btn tweet-btn-card" title="Compose Tweet for this update" data-id="${update.id}">
                        <i class="fa-brands fa-x-twitter"></i>
                    </button>
                    <a href="${update.link}" target="_blank" rel="noopener" class="card-action-btn" title="View in original Google Cloud docs">
                        <i class="fa-solid fa-arrow-up-right-from-square"></i>
                    </a>
                </div>
            </div>
            <div class="note-content">
                ${update.html}
            </div>
        `;
        
        notesContainer.appendChild(card);
    });

    // Attach Event Listeners to individual Tweet buttons
    document.querySelectorAll('.tweet-btn-card').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const updateId = e.currentTarget.dataset.id;
            const updateObj = releaseUpdates.find(u => u.id === updateId);
            if (updateObj) {
                openTweetModal(updateObj);
            }
        });
    });
}

// Open Tweet Composer Modal
function openTweetModal(update) {
    currentUpdate = update;
    
    // Automatically toggle custom hashtags based on content (e.g. Gemini, external tables)
    updateQuickHashtags(update);
    
    // Set text draft
    regenerateTweet();
    
    // Show Modal
    tweetModal.classList.add('active');
    tweetModal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden'; // Lock background scroll
    tweetTextarea.focus();
}

// Close Tweet Composer Modal
function closeTweetModal() {
    tweetModal.classList.remove('active');
    tweetModal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = ''; // Unlock scroll
    currentUpdate = null;
}

// Toggle appropriate default hashtags based on content keywords
function updateQuickHashtags(update) {
    const textLower = update.text.toLowerCase();
    
    // Reset hashtags to defaults
    activeHashtags = ['#BigQuery', '#GoogleCloud'];
    
    // Detect Gemini
    const geminiBtn = hashtagTogglesContainer.querySelector('[data-tag="#Gemini"]');
    if (textLower.includes('gemini') || textLower.includes('assist') || textLower.includes('ai.')) {
        if (!activeHashtags.includes('#Gemini')) activeHashtags.push('#Gemini');
        geminiBtn.classList.add('active');
    } else {
        geminiBtn.classList.remove('active');
    }
    
    // Update active classes on standard buttons
    document.querySelectorAll('.tag-toggle-btn').forEach(btn => {
        const tag = btn.dataset.tag;
        if (activeHashtags.includes(tag)) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });
}

// Generate Tweet text using templates and selected options
function regenerateTweet() {
    if (!currentUpdate) return;
    
    const maxTextLen = 140; // Max release note content inside a tweet to avoid overflow
    let slicedText = currentUpdate.text;
    if (slicedText.length > maxTextLen) {
        slicedText = slicedText.substring(0, maxTextLen) + '...';
    }
    
    const tagsStr = activeHashtags.join(' ');
    
    let tweetDraft = '';
    
    if (currentTemplate === 'standard') {
        tweetDraft = `📢 BigQuery Release [${currentUpdate.type}] (${currentUpdate.date}):\n\n${slicedText}\n\nRead details: ${currentUpdate.link}\n\n${tagsStr}`;
    } else if (currentTemplate === 'tech-lead') {
        tweetDraft = `🚀 New in BigQuery! [${currentUpdate.type}] added on ${currentUpdate.date}:\n\n👉 ${slicedText}\n\n🔗 Docs: ${currentUpdate.link}\n\n${tagsStr}`;
    } else if (currentTemplate === 'minimalist') {
        tweetDraft = `BigQuery ${currentUpdate.type} (${currentUpdate.date})\n\n${slicedText}\n\n${currentUpdate.link}\n${tagsStr}`;
    }
    
    tweetTextarea.value = tweetDraft;
    updateCharCount(tweetDraft.length);
}

// Update Character Count and SVG Progress circle
function updateCharCount(len) {
    charCounter.textContent = `${len} / 280`;
    
    // Color states
    charCounter.classList.remove('warning', 'danger');
    if (len >= 250 && len <= 280) {
        charCounter.classList.add('warning');
    } else if (len > 280) {
        charCounter.classList.add('danger');
    }
    
    // Draw Progress Ring
    const radius = 10;
    const circumference = 2 * Math.PI * radius; // 62.83
    const percentage = Math.min(len / 280, 1.0);
    const strokeDashoffset = circumference - (percentage * circumference);
    
    progressCircle.style.strokeDashoffset = strokeDashoffset;
    
    // Ring Color
    if (len > 280) {
        progressCircle.style.stroke = '#f43f5e'; // red
    } else if (len >= 250) {
        progressCircle.style.stroke = '#fbbf24'; // amber
    } else {
        progressCircle.style.stroke = '#1d9bf0'; // X Blue
    }
}

// Copy Tweet Content to Clipboard
async function copyTweetToClipboard() {
    const text = tweetTextarea.value;
    try {
        await navigator.clipboard.writeText(text);
        
        // Visual Success Feedback on Button
        const originalText = copyTweetBtn.innerHTML;
        copyTweetBtn.innerHTML = '<i class="fa-solid fa-check"></i> Copied!';
        copyTweetBtn.style.color = '#10b981';
        copyTweetBtn.style.borderColor = 'rgba(16, 185, 129, 0.3)';
        
        setTimeout(() => {
            copyTweetBtn.innerHTML = originalText;
            copyTweetBtn.style.color = '';
            copyTweetBtn.style.borderColor = '';
        }, 2000);
    } catch (err) {
        console.error('Failed to copy text: ', err);
        alert('Failed to copy to clipboard.');
    }
}

// Publish Tweet via Twitter Web Intent
function publishTweet() {
    const text = tweetTextarea.value;
    const tweetUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(tweetUrl, '_blank', 'width=550,height=420,referrerpolicy=no-referrer');
}

// Helper UI functions
function showLoader() { feedLoader.style.display = 'flex'; }
function hideLoader() { feedLoader.style.display = 'none'; }
function showError(msg) {
    errorMessage.textContent = msg;
    errorContainer.style.display = 'block';
}
function hideError() { errorContainer.style.display = 'none'; }
function showEmpty() { emptyContainer.style.display = 'block'; }
function hideEmpty() { emptyContainer.style.display = 'none'; }
