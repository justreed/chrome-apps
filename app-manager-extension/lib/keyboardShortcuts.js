/**
 * Keyboard Shortcuts Module
 * Provides keyboard navigation and shortcuts for the extension
 */

export class KeyboardShortcuts {
    constructor() {
        this.shortcuts = {
            '/': { action: 'focusSearch', description: 'Focus search' },
            'Escape': { action: 'clearSearch', description: 'Clear search' },
            'g g': { action: 'scrollTop', description: 'Go to top' },
            'g b': { action: 'scrollBottom', description: 'Go to bottom' },
            'r': { action: 'refresh', description: 'Refresh apps' },
            'v': { action: 'toggleView', description: 'Toggle view mode' },
            'c': { action: 'toggleCategories', description: 'Toggle categories' },
            't': { action: 'toggleTheme', description: 'Toggle theme' },
            'k': { action: 'commandPalette', description: 'Open command palette', ctrl: true },
            'a': { action: 'selectAll', description: 'Select all', ctrl: true },
            'd': { action: 'deselectAll', description: 'Deselect all' },
            's': { action: 'startSelected', description: 'Start selected apps' },
            'x': { action: 'stopSelected', description: 'Stop selected apps' },
            '?': { action: 'showHelp', description: 'Show shortcuts help', shift: true }
        };
        
        this.sequence = [];
        this.sequenceTimer = null;
        this.appManager = null;
    }

    init(appManager) {
        this.appManager = appManager;
        this.setupEventListeners();
    }

    setupEventListeners() {
        document.addEventListener('keydown', (e) => this.handleKeyDown(e));
    }

    handleKeyDown(e) {
        // Don't handle shortcuts when typing in input fields
        if (this.isInputFocused() && e.key !== 'Escape') {
            return;
        }

        // Build key combination string
        let key = e.key;
        if (e.ctrlKey && key !== 'Control') key = 'Ctrl+' + key;
        if (e.shiftKey && key !== 'Shift') key = 'Shift+' + key;
        if (e.altKey && key !== 'Alt') key = 'Alt+' + key;

        // Handle sequence shortcuts (like 'g g')
        this.sequence.push(e.key);
        const sequenceStr = this.sequence.join(' ');
        
        clearTimeout(this.sequenceTimer);
        this.sequenceTimer = setTimeout(() => {
            this.sequence = [];
        }, 500);

        // Check for matching shortcut
        let shortcut = null;
        
        // Check single key shortcuts
        for (const [keys, config] of Object.entries(this.shortcuts)) {
            if (this.matchesShortcut(e, keys, config)) {
                shortcut = config;
                break;
            }
        }

        // Check sequence shortcuts
        if (!shortcut) {
            for (const [keys, config] of Object.entries(this.shortcuts)) {
                if (keys === sequenceStr) {
                    shortcut = config;
                    this.sequence = [];
                    break;
                }
            }
        }

        if (shortcut) {
            e.preventDefault();
            this.executeAction(shortcut.action);
        }
    }

    matchesShortcut(event, keys, config) {
        if (keys.includes(' ')) return false; // Skip sequence shortcuts
        
        const keyMatch = event.key === keys || event.key.toLowerCase() === keys.toLowerCase();
        const ctrlMatch = config.ctrl ? event.ctrlKey : !event.ctrlKey;
        const shiftMatch = config.shift ? event.shiftKey : !event.shiftKey;
        const altMatch = config.alt ? event.altKey : !event.altKey;
        
        return keyMatch && ctrlMatch && shiftMatch && altMatch;
    }

    isInputFocused() {
        const activeElement = document.activeElement;
        return activeElement && (
            activeElement.tagName === 'INPUT' ||
            activeElement.tagName === 'TEXTAREA' ||
            activeElement.contentEditable === 'true'
        );
    }

    executeAction(action) {
        if (!this.appManager) return;

        switch (action) {
            case 'focusSearch':
                document.getElementById('searchInput').focus();
                break;
                
            case 'clearSearch':
                const searchInput = document.getElementById('searchInput');
                searchInput.value = '';
                this.appManager.currentSearch = '';
                this.appManager.renderApps();
                searchInput.blur();
                break;
                
            case 'scrollTop':
                window.scrollTo({ top: 0, behavior: 'smooth' });
                break;
                
            case 'scrollBottom':
                window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
                break;
                
            case 'refresh':
                this.appManager.refreshApps();
                break;
                
            case 'toggleView':
                this.appManager.toggleViewMode();
                break;
                
            case 'toggleCategories':
                this.appManager.toggleCategoryGrouping();
                break;
                
            case 'toggleTheme':
                this.appManager.theme.toggle();
                break;
                
            case 'commandPalette':
                this.openCommandPalette();
                break;
                
            case 'selectAll':
                this.appManager.selectAllApps();
                break;
                
            case 'deselectAll':
                this.appManager.deselectAllApps();
                break;
                
            case 'startSelected':
                this.appManager.startSelectedApps();
                break;
                
            case 'stopSelected':
                this.appManager.stopSelectedApps();
                break;
                
            case 'showHelp':
                this.showShortcutsHelp();
                break;
        }
    }

    openCommandPalette() {
        // Create command palette modal
        const modal = document.createElement('div');
        modal.className = 'command-palette-modal';
        modal.innerHTML = `
            <div class="command-palette">
                <input type="text" id="commandInput" placeholder="Type a command..." autocomplete="off">
                <div id="commandSuggestions" class="command-suggestions"></div>
            </div>
        `;
        
        document.body.appendChild(modal);
        
        const input = document.getElementById('commandInput');
        const suggestions = document.getElementById('commandSuggestions');
        
        // Focus input
        input.focus();
        
        // Build command list
        const commands = [
            { name: 'Start all apps', action: () => this.appManager.startAllApps() },
            { name: 'Stop all apps', action: () => this.appManager.stopAllApps() },
            { name: 'Restart all running apps', action: () => this.appManager.restartRunningApps() },
            { name: 'Toggle theme', action: () => this.appManager.theme.toggle() },
            { name: 'Toggle view mode', action: () => this.appManager.toggleViewMode() },
            { name: 'Toggle categories', action: () => this.appManager.toggleCategoryGrouping() },
            { name: 'Export app list', action: () => this.appManager.exportAppList() },
            { name: 'Show shortcuts', action: () => this.showShortcutsHelp() },
            { name: 'Clear all logs', action: () => this.appManager.clearAllLogs() },
            { name: 'Check for updates', action: () => this.appManager.checkForUpdates() }
        ];
        
        // Add app-specific commands
        const apps = this.appManager.registry.getApps();
        apps.forEach(app => {
            commands.push({ name: `Start ${app.name}`, action: () => this.appManager.handleAction(app.id, 'start') });
            commands.push({ name: `Stop ${app.name}`, action: () => this.appManager.handleAction(app.id, 'stop') });
            commands.push({ name: `Show ${app.name} logs`, action: () => this.appManager.handleAction(app.id, 'logs') });
        });
        
        // Filter and display suggestions
        const updateSuggestions = () => {
            const query = input.value.toLowerCase();
            const filtered = commands.filter(cmd => cmd.name.toLowerCase().includes(query));
            
            suggestions.innerHTML = filtered.slice(0, 10).map((cmd, index) => `
                <div class="command-suggestion ${index === 0 ? 'selected' : ''}" data-index="${index}">
                    ${cmd.name}
                </div>
            `).join('');
        };
        
        updateSuggestions();
        
        // Handle input
        input.addEventListener('input', updateSuggestions);
        
        // Handle selection
        let selectedIndex = 0;
        
        input.addEventListener('keydown', (e) => {
            const suggestionElements = suggestions.querySelectorAll('.command-suggestion');
            
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                selectedIndex = Math.min(selectedIndex + 1, suggestionElements.length - 1);
                this.updateSelectedSuggestion(suggestionElements, selectedIndex);
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                selectedIndex = Math.max(selectedIndex - 1, 0);
                this.updateSelectedSuggestion(suggestionElements, selectedIndex);
            } else if (e.key === 'Enter') {
                e.preventDefault();
                const query = input.value.toLowerCase();
                const filtered = commands.filter(cmd => cmd.name.toLowerCase().includes(query));
                if (filtered[selectedIndex]) {
                    filtered[selectedIndex].action();
                    document.body.removeChild(modal);
                }
            } else if (e.key === 'Escape') {
                document.body.removeChild(modal);
            }
        });
        
        // Handle click outside
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                document.body.removeChild(modal);
            }
        });
    }

    updateSelectedSuggestion(elements, index) {
        elements.forEach((el, i) => {
            el.classList.toggle('selected', i === index);
        });
    }

    showShortcutsHelp() {
        const modal = document.createElement('div');
        modal.className = 'shortcuts-modal';
        modal.innerHTML = `
            <div class="shortcuts-content">
                <h3>Keyboard Shortcuts</h3>
                <div class="shortcuts-list">
                    ${Object.entries(this.shortcuts).map(([key, config]) => `
                        <div class="shortcut-item">
                            <span class="shortcut-key">${this.formatShortcutKey(key, config)}</span>
                            <span class="shortcut-description">${config.description}</span>
                        </div>
                    `).join('')}
                </div>
                <button class="btn btn-primary" onclick="this.closest('.shortcuts-modal').remove()">Close</button>
            </div>
        `;
        
        document.body.appendChild(modal);
        
        // Close on escape
        const closeHandler = (e) => {
            if (e.key === 'Escape') {
                modal.remove();
                document.removeEventListener('keydown', closeHandler);
            }
        };
        document.addEventListener('keydown', closeHandler);
    }

    formatShortcutKey(key, config) {
        let formatted = key;
        if (config.ctrl) formatted = 'Ctrl + ' + formatted;
        if (config.shift) formatted = 'Shift + ' + formatted;
        if (config.alt) formatted = 'Alt + ' + formatted;
        return formatted;
    }
}