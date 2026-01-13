// Roam Breadcrumbs Extension
// Tracks navigation history and displays breadcrumbs in the topbar

const CONFIG = {
  maxBreadcrumbs: 8,
  truncateLength: 25,
  panelId: "roam-breadcrumbs-panel",
};

let history = [];
let currentLocation = null;
let hashChangeListener = null;
let extensionAPI = null;

// ============ HISTORY TRACKING ============

function getLocationFromHash() {
  const hash = window.location.hash;
  
  // Page: #/app/GRAPH/page/PAGE_UID
  const pageMatch = hash.match(/\/page\/([a-zA-Z0-9_-]+)/);
  if (pageMatch) {
    return { type: "page", uid: pageMatch[1] };
  }
  
  // Block reference: #/app/GRAPH/page/PAGE_UID?block=BLOCK_UID (sometimes)
  // Or direct block zoom
  const blockMatch = hash.match(/\/page\/[^?]+\?.*block=([a-zA-Z0-9_-]+)/);
  if (blockMatch) {
    return { type: "block", uid: blockMatch[1] };
  }
  
  return null;
}

async function getBlockOrPageInfo(uid) {
  // First try to get page title
  const pageResult = await window.roamAlphaAPI.q(`
    [:find ?title
     :where [?e :block/uid "${uid}"]
            [?e :node/title ?title]]
  `);
  
  if (pageResult && pageResult.length > 0 && pageResult[0][0]) {
    return {
      uid,
      type: "page",
      title: pageResult[0][0],
    };
  }
  
  // Otherwise get block string
  const blockResult = await window.roamAlphaAPI.q(`
    [:find ?string
     :where [?e :block/uid "${uid}"]
            [?e :block/string ?string]]
  `);
  
  if (blockResult && blockResult.length > 0) {
    return {
      uid,
      type: "block",
      title: blockResult[0][0] || "(empty block)",
    };
  }
  
  return null;
}

function stripMarkdown(text) {
  if (!text) return "";
  return text
    .replace(/\*\*([^*]+)\*\*/g, "$1")  // bold
    .replace(/__([^_]+)__/g, "$1")       // bold alt
    .replace(/\*([^*]+)\*/g, "$1")       // italic
    .replace(/_([^_]+)_/g, "$1")         // italic alt
    .replace(/~~([^~]+)~~/g, "$1")       // strikethrough
    .replace(/\[\[([^\]]+)\]\]/g, "$1")  // page refs
    .replace(/\(\(([^)]+)\)\)/g, "→")    // block refs (just show arrow)
    .replace(/```[^`]*```/g, "[code]")   // code blocks
    .replace(/`([^`]+)`/g, "$1")         // inline code
    .replace(/!\[.*?\]\(.*?\)/g, "[img]") // images
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1") // links
    .replace(/{{.*?}}/g, "")             // components
    .replace(/#\[\[([^\]]+)\]\]/g, "#$1") // tag page refs
    .replace(/#([^\s]+)/g, "#$1")        // tags
    .trim();
}

async function handleNavigation() {
  const location = getLocationFromHash();
  if (!location) return;
  
  // Don't add duplicate consecutive entries
  if (currentLocation && currentLocation.uid === location.uid) {
    return;
  }
  
  const info = await getBlockOrPageInfo(location.uid);
  if (!info) return;
  
  // Remove any existing entry for this uid (to move it to front)
  history = history.filter(item => item.uid !== info.uid);
  
  // Add to front of history
  history.unshift(info);
  
  // Trim to max length
  if (history.length > CONFIG.maxBreadcrumbs + 1) {
    history = history.slice(0, CONFIG.maxBreadcrumbs + 1);
  }
  
  currentLocation = location;
  renderBreadcrumbs();
}

// ============ NAVIGATION ============

function navigateTo(uid, type) {
  if (type === "page") {
    window.roamAlphaAPI.ui.mainWindow.openPage({ page: { uid } });
  } else {
    window.roamAlphaAPI.ui.mainWindow.openBlock({ block: { uid } });
  }
}

// ============ RENDERING ============

function truncateText(text, maxLength) {
  const cleaned = stripMarkdown(text);
  if (cleaned.length <= maxLength) return cleaned;
  return cleaned.substring(0, maxLength - 1) + "…";
}

function createBreadcrumbElement(item, isCurrent) {
  const el = document.createElement("span");
  el.className = `breadcrumb-item ${item.type === "page" ? "breadcrumb-page" : "breadcrumb-block"} ${isCurrent ? "breadcrumb-current" : ""}`;
  el.textContent = truncateText(item.title, CONFIG.truncateLength);
  el.title = stripMarkdown(item.title); // Full text on hover
  
  if (!isCurrent) {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      navigateTo(item.uid, item.type);
    });
  }
  
  return el;
}

function createSeparator() {
  const sep = document.createElement("span");
  sep.className = "breadcrumb-separator";
  sep.textContent = "›";
  return sep;
}

function renderBreadcrumbs() {
  const container = document.getElementById(CONFIG.panelId);
  if (!container) return;
  
  const content = container.querySelector(".breadcrumbs-content");
  if (!content) return;
  
  content.innerHTML = "";
  
  if (history.length === 0) {
    content.textContent = "No history yet";
    return;
  }
  
  // Display in order: oldest ... newest (current)
  // So we reverse the history array for display
  const displayOrder = [...history].reverse();
  
  displayOrder.forEach((item, index) => {
    const isCurrent = index === displayOrder.length - 1;
    
    if (index > 0) {
      content.appendChild(createSeparator());
    }
    
    content.appendChild(createBreadcrumbElement(item, isCurrent));
  });
}

// ============ UI SETUP ============

function createBreadcrumbsPanel() {
  // Remove existing if present
  const existing = document.getElementById(CONFIG.panelId);
  if (existing) existing.remove();
  
  const panel = document.createElement("div");
  panel.id = CONFIG.panelId;
  panel.innerHTML = `
    <div class="breadcrumbs-content"></div>
  `;
  
  // Find topbar and insert
  const topbar = document.querySelector(".rm-topbar");
  if (topbar) {
    // Insert after the sidebar toggle, before the search
    const firstChild = topbar.firstChild;
    if (firstChild) {
      topbar.insertBefore(panel, firstChild.nextSibling);
    } else {
      topbar.appendChild(panel);
    }
  }
  
  return panel;
}

function injectStyles() {
  const styleId = "roam-breadcrumbs-styles";
  if (document.getElementById(styleId)) return;
  
  const styles = document.createElement("style");
  styles.id = styleId;
  styles.textContent = `
    #${CONFIG.panelId} {
      display: flex;
      align-items: center;
      padding: 0 12px;
      flex-grow: 1;
      min-width: 0;
      overflow: hidden;
    }
    
    .breadcrumbs-content {
      display: flex;
      align-items: center;
      gap: 4px;
      overflow: hidden;
      white-space: nowrap;
      font-size: 13px;
    }
    
    .breadcrumb-item {
      padding: 3px 8px;
      border-radius: 4px;
      cursor: pointer;
      transition: background-color 0.15s ease;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 200px;
    }
    
    .breadcrumb-item:hover:not(.breadcrumb-current) {
      background-color: rgba(0, 0, 0, 0.08);
    }
    
    .breadcrumb-page {
      color: #137cbd;
      font-weight: 500;
    }
    
    .breadcrumb-block {
      color: #5c7080;
      font-style: italic;
    }
    
    .breadcrumb-block::before {
      content: "•";
      margin-right: 4px;
      opacity: 0.5;
    }
    
    .breadcrumb-current {
      background-color: rgba(19, 124, 189, 0.1);
      cursor: default;
    }
    
    .breadcrumb-separator {
      color: #8a9ba8;
      margin: 0 2px;
      user-select: none;
    }
    
    /* Dark mode support */
    .bp3-dark #${CONFIG.panelId} .breadcrumb-item:hover:not(.breadcrumb-current) {
      background-color: rgba(255, 255, 255, 0.1);
    }
    
    .bp3-dark #${CONFIG.panelId} .breadcrumb-page {
      color: #48aff0;
    }
    
    .bp3-dark #${CONFIG.panelId} .breadcrumb-block {
      color: #a7b6c2;
    }
    
    .bp3-dark #${CONFIG.panelId} .breadcrumb-current {
      background-color: rgba(72, 175, 240, 0.15);
    }
    
    .bp3-dark #${CONFIG.panelId} .breadcrumb-separator {
      color: #5c7080;
    }
  `;
  
  document.head.appendChild(styles);
}

function removeStyles() {
  const styles = document.getElementById("roam-breadcrumbs-styles");
  if (styles) styles.remove();
}

// ============ EXTENSION LIFECYCLE ============

function onload({ extensionAPI: api }) {
  extensionAPI = api;
  
  console.log("Roam Breadcrumbs: Loading...");
  
  // Inject styles
  injectStyles();
  
  // Create UI
  createBreadcrumbsPanel();
  
  // Set up navigation listener
  hashChangeListener = () => handleNavigation();
  window.addEventListener("hashchange", hashChangeListener);
  
  // Handle initial location
  handleNavigation();
  
  console.log("Roam Breadcrumbs: Loaded successfully");
}

function onunload() {
  console.log("Roam Breadcrumbs: Unloading...");
  
  // Remove listener
  if (hashChangeListener) {
    window.removeEventListener("hashchange", hashChangeListener);
  }
  
  // Remove UI
  const panel = document.getElementById(CONFIG.panelId);
  if (panel) panel.remove();
  
  // Remove styles
  removeStyles();
  
  // Clear state
  history = [];
  currentLocation = null;
  extensionAPI = null;
  
  console.log("Roam Breadcrumbs: Unloaded");
}

export default {
  onload,
  onunload,
};
