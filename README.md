# Roam Breadcrumbs

A Roam Research extension that displays navigation breadcrumbs showing your recently visited pages and blocks.

## Features

- **History tracking**: Automatically tracks pages and blocks you visit
- **Breadcrumbs display**: Shows recent history in the topbar, from oldest (left) to current (right)
- **Quick navigation**: Click any breadcrumb to jump back to that location
- **Visual distinction**: Pages and blocks are styled differently
  - Pages: Blue, bold
  - Blocks: Gray, italic, with a bullet prefix
- **Truncation with tooltips**: Long titles are truncated, with full text shown on hover
- **Dark mode support**: Adapts to Roam's dark theme

## Installation

### For Development (Unpacked)

1. Clone this repository
2. In Roam, go to Settings → Extensions → Developer Mode
3. Click "Load unpacked extension" and select the extension folder

Note: The `extension.js` file in the root is the entry point that Roam loads directly.

### Via Roam Depot (once published)

1. Go to Roam Depot
2. Search for "Breadcrumbs"
3. Click Install

## Configuration

Currently, the following can be configured by editing `src/index.js`:

```javascript
const CONFIG = {
  maxBreadcrumbs: 8,      // Maximum number of history items to show
  truncateLength: 25,     // Max characters before truncating
  panelId: "roam-breadcrumbs-panel",
};
```

## How It Works

The extension:

1. Listens to `hashchange` events to detect navigation
2. Parses the URL to extract page/block UIDs
3. Queries Roam's API to get titles/content
4. Maintains a history array (most recent first internally)
5. Renders breadcrumbs in reverse order (oldest → newest) in the topbar

## Future Improvements

- [ ] Settings panel for configurable options
- [ ] Keyboard shortcuts for back/forward navigation
- [ ] Option to persist history across sessions
- [ ] Right-click context menu with more options
- [ ] Different display modes (dropdown, sidebar panel)
- [ ] Filter to exclude certain pages (like Daily Notes)

## Development

```bash
# Install dependencies
npm install

# Build for production
npm run build

# Development mode (watches for changes)
npm run dev
```

## License

MIT
