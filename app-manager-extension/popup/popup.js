/**
 * Main Popup Script
 * Coordinates all modules and handles UI interactions
 */

import { AppRegistry } from '../lib/appRegistry.js';
import { StatusChecker } from '../lib/statusChecker.js';
import { SearchEngine } from '../lib/searchEngine.js';
import { CommandRunner } from '../lib/commandRunner.js';
import { AppCategories } from '../lib/appCategories.js';
import { KeyboardShortcuts } from '../lib/keyboardShortcuts.js';
import { ThemeManager } from '../lib/themeManager.js';

class AppManager {
    constructor() {
        this.registry = new AppRegistry();
        this.statusChecker = new StatusChecker();
        this.searchEngine = new SearchEngine();
        this.commandRunner = new CommandRunner();
        this.categories = new AppCategories();
        this.shortcuts = new KeyboardShortcuts();
        this.theme = new ThemeManager();
        
        this.currentFilter = 'all';
        this.currentSearch = '';
        this.displayedApps = [];
        this.viewMode = 'card'; // 'card' or 'compact'
        this.groupByCategory = false;
        this.selectedApps = new Set();
        
        this.init();
    }

    async init() {
        try {
            // Show loading
            this.showLoading(true);
            
            // Load registry
            const loaded = await this.registry.load();
            if (!loaded && this.registry.lastError) {
                this.showError(this.registry.lastError);
            }
            
            // Setup event listeners
            this.setupEventListeners();
            
            // Auto-focus search input
            const searchInput = document.getElementById('searchInput');
            searchInput.focus();
            
            // Initialize keyboard shortcuts
            this.shortcuts.init(this);
            
            // Initialize theme
            await this.theme.init();
            
            // Load user preferences
            await this.loadPreferences();
            
            // Initial render
            await this.refreshApps();
            
        } catch (error) {
            console.error('Initialization failed:', error);
            this.showError('Failed to initialize: ' + error.message);
        } finally {
            this.showLoading(false);
        }
    }

    setupEventListeners() {
        // Search input with real-time filtering
        const searchInput = document.getElementById('searchInput');
        let searchTimeout;
        searchInput.addEventListener('input', (e) => {
            this.currentSearch = e.target.value;
            // Clear previous timeout
            clearTimeout(searchTimeout);
            // Add small debounce for better performance
            searchTimeout = setTimeout(() => {
                this.renderApps();
            }, 150);
        });

        // Refresh button
        document.getElementById('refreshBtn').addEventListener('click', () => {
            this.refreshApps();
        });

        // Filter buttons
        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                this.setFilter(e.target.dataset.filter);
            });
        });

        // Modal close buttons
        document.querySelectorAll('.modal-close').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.target.closest('.modal').classList.add('hidden');
            });
        });

        // Copy JSON button
        document.getElementById('copyJsonBtn').addEventListener('click', () => {
            const content = document.getElementById('detailsContent').textContent;
            navigator.clipboard.writeText(content);
            this.showToast('JSON copied to clipboard');
        });

        // Clear output button
        document.getElementById('clearOutputBtn').addEventListener('click', () => {
            document.getElementById('outputContent').textContent = '';
        });
    }

    async refreshApps() {
        try {
            this.showLoading(true);
            
            // Reload registry
            await this.registry.load();
            
            // Get all apps
            const apps = this.registry.getApps();
            
            // Check status for all apps
            const statusMap = await this.statusChecker.checkAllApps(apps);
            
            // Update app statuses
            Object.entries(statusMap).forEach(([appId, status]) => {
                this.registry.updateAppStatus(appId, status);
            });
            
            // Render apps
            this.renderApps();
            
        } catch (error) {
            console.error('Refresh failed:', error);
            this.showError('Failed to refresh: ' + error.message);
        } finally {
            this.showLoading(false);
        }
    }

    renderApps() {
        const apps = this.registry.getApps();
        
        // Apply search
        let filtered = this.currentSearch 
            ? this.searchEngine.searchApps(apps, this.currentSearch)
            : apps;
        
        // Apply filter
        if (this.currentFilter !== 'all') {
            filtered = this.searchEngine.filterApps(filtered, {
                status: this.currentFilter === 'running' ? 'running' : 
                        this.currentFilter === 'stopped' ? 'stopped' : null,
                type: this.currentFilter === 'docker' ? 'docker' : null
            });
        }
        
        // Sort by name
        filtered = this.searchEngine.sortApps(filtered, 'name');
        
        this.displayedApps = filtered;
        
        // Render based on grouping preference
        if (this.groupByCategory) {
            this.renderGroupedApps(filtered);
        } else {
            this.renderAppList(filtered);
        }
    }

    renderAppList(apps) {
        const appList = document.getElementById('appList');
        
        if (apps.length === 0) {
            appList.innerHTML = '<div class="empty-state">No applications found</div>';
            return;
        }
        
        appList.innerHTML = apps.map(app => this.renderAppCard(app)).join('');
        
        // Attach event handlers to the new elements
        this.attachCardEventHandlers();
    }

    renderAppCard(app) {
        const statusClass = app.status || 'unknown';
        const hasWebInterface = app.web_interface ? true : false;
        
        return `
            <div class="app-card ${this.viewMode}" data-app-id="${app.id}">
                <div class="app-header">
                    <div class="app-name-container">
                        <span class="status-indicator ${statusClass}"></span>
                        <span class="app-name">${this.escapeHtml(app.name)}</span>
                        <span class="app-type">${app.type}</span>
                        ${app.project_folder ? `<span class="app-folder" title="Project: ${app.project_folder}">📁 ${app.project_folder}</span>` : ''}
                    </div>
                    ${this.viewMode === 'card' ? `
                    <div class="app-selection">
                        <input type="checkbox" class="app-checkbox" data-app-id="${app.id}" 
                               ${this.selectedApps.has(app.id) ? 'checked' : ''}>
                    </div>` : ''}
                </div>
                
                <div class="app-info">
                    ${app.description ? `<div class="app-description">${this.escapeHtml(app.description)}</div>` : ''}
                    ${app.local_ports && app.local_ports.length > 0 ? 
                        app.local_ports.map(port => `<span class="app-port">:${port}</span>`).join('') : ''}
                    ${hasWebInterface ? 
                        `<a href="#" class="app-url" data-url="${app.web_interface}">Open Web Interface</a>` : ''}
                </div>
                
                <div class="app-actions">
                    ${this.renderActionButtons(app)}
                </div>
                
                <div class="app-details-toggle" data-app-id="${app.id}">
                    Show Details ▼
                </div>
            </div>
        `;
    }

    renderActionButtons(app) {
        const buttons = [];
        const commands = this.registry.getAppCommands(app.id);
        
        // Add action buttons based on status and available commands
        if (app.status === 'stopped' && (commands.start || app.type === 'docker')) {
            buttons.push(`<button class="btn btn-primary" data-action="start">Start</button>`);
        }
        
        if (app.status === 'running') {
            if (commands.stop || app.type === 'docker') {
                buttons.push(`<button class="btn btn-danger" data-action="stop">Stop</button>`);
            }
            if (commands.restart || app.type === 'docker') {
                buttons.push(`<button class="btn btn-warning" data-action="restart">Restart</button>`);
            }
        }
        
        if (commands.logs || app.type === 'docker') {
            buttons.push(`<button class="btn btn-info" data-action="logs">Logs</button>`);
        }
        
        if (commands.status) {
            buttons.push(`<button class="btn btn-secondary" data-action="status">Status</button>`);
        }
        
        buttons.push(`<button class="btn btn-secondary" data-action="json">JSON</button>`);
        
        return buttons.join('');
    }

    attachCardEventHandlers() {
        // Action buttons
        document.querySelectorAll('.app-actions .btn').forEach(btn => {
            btn.addEventListener('click', async (e) => {
                const action = e.target.dataset.action;
                const card = e.target.closest('.app-card');
                const appId = card.dataset.appId;
                await this.handleAction(appId, action);
            });
        });
        
        // Web interface links
        document.querySelectorAll('.app-url').forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                chrome.tabs.create({ url: e.target.dataset.url });
            });
        });
        
        // Details toggle
        document.querySelectorAll('.app-details-toggle').forEach(toggle => {
            toggle.addEventListener('click', (e) => {
                const appId = e.target.dataset.appId;
                this.toggleAppDetails(appId);
            });
        });
    }

    async handleAction(appId, action) {
        const app = this.registry.getApp(appId);
        if (!app) return;
        
        try {
            let result;
            
            switch (action) {
                case 'start':
                    result = await this.commandRunner.startApp(app);
                    this.showToast(`Starting ${app.name}...`);
                    setTimeout(() => this.refreshAppStatus(appId), 2000);
                    break;
                    
                case 'stop':
                    result = await this.commandRunner.stopApp(app);
                    this.showToast(`Stopping ${app.name}...`);
                    setTimeout(() => this.refreshAppStatus(appId), 2000);
                    break;
                    
                case 'restart':
                    result = await this.commandRunner.restartApp(app);
                    this.showToast(`Restarting ${app.name}...`);
                    setTimeout(() => this.refreshAppStatus(appId), 3000);
                    break;
                    
                case 'logs':
                    result = await this.commandRunner.getAppLogs(app);
                    this.showOutput(app.name + ' Logs', result.output);
                    break;
                    
                case 'status':
                    result = await this.commandRunner.executeCommand(app, 'status');
                    this.showOutput(app.name + ' Status', result.output);
                    break;
                    
                case 'json':
                    this.showJsonDetails(app);
                    break;
            }
            
        } catch (error) {
            console.error(`Action ${action} failed for ${appId}:`, error);
            this.showError(`Failed to ${action} ${app.name}: ${error.message}`);
        }
    }

    async refreshAppStatus(appId) {
        const app = this.registry.getApp(appId);
        if (!app) return;
        
        const newStatus = await this.statusChecker.refreshAppStatus(app);
        this.registry.updateAppStatus(appId, newStatus);
        this.renderApps();
    }

    toggleAppDetails(appId) {
        const app = this.registry.getApp(appId);
        if (!app) return;
        
        // For now, show JSON modal
        this.showJsonDetails(app);
    }

    showJsonDetails(app) {
        const modal = document.getElementById('detailsModal');
        const content = document.getElementById('detailsContent');
        
        // Create a clean copy without status field
        const cleanApp = { ...app };
        delete cleanApp.status;
        delete cleanApp.__highlights;
        
        content.textContent = JSON.stringify(cleanApp, null, 2);
        modal.classList.remove('hidden');
    }

    showOutput(title, output) {
        const modal = document.getElementById('outputModal');
        const content = document.getElementById('outputContent');
        
        modal.querySelector('h3').textContent = title;
        content.textContent = output || 'No output';
        modal.classList.remove('hidden');
    }

    setFilter(filter) {
        this.currentFilter = filter;
        
        // Update UI
        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.filter === filter);
        });
        
        this.renderApps();
    }

    showLoading(show) {
        const loading = document.getElementById('loadingIndicator');
        const appList = document.getElementById('appList');
        
        if (show) {
            loading.classList.remove('hidden');
            appList.style.display = 'none';
        } else {
            loading.classList.add('hidden');
            appList.style.display = 'block';
        }
        
        // Animate refresh button
        const refreshBtn = document.getElementById('refreshBtn');
        refreshBtn.classList.toggle('spinning', show);
    }

    showError(message) {
        const errorContainer = document.getElementById('errorContainer');
        errorContainer.textContent = message;
        errorContainer.classList.remove('hidden');
        
        setTimeout(() => {
            errorContainer.classList.add('hidden');
        }, 5000);
    }

    showToast(message) {
        // Simple toast notification (you could enhance this)
        const toast = document.createElement('div');
        toast.className = 'toast';
        toast.textContent = message;
        toast.style.cssText = `
            position: fixed;
            bottom: 20px;
            right: 20px;
            background: #333;
            color: white;
            padding: 12px 20px;
            border-radius: 4px;
            z-index: 2000;
            animation: slideIn 0.3s;
        `;
        
        document.body.appendChild(toast);
        
        setTimeout(() => {
            toast.remove();
        }, 3000);
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    // New methods for enhanced features
    
    async loadPreferences() {
        try {
            const result = await chrome.storage.local.get(['viewMode', 'groupByCategory']);
            if (result.viewMode) this.viewMode = result.viewMode;
            if (result.groupByCategory !== undefined) this.groupByCategory = result.groupByCategory;
        } catch (error) {
            console.error('Failed to load preferences:', error);
        }
    }

    async savePreferences() {
        try {
            await chrome.storage.local.set({
                viewMode: this.viewMode,
                groupByCategory: this.groupByCategory
            });
        } catch (error) {
            console.error('Failed to save preferences:', error);
        }
    }

    toggleViewMode() {
        this.viewMode = this.viewMode === 'card' ? 'compact' : 'card';
        this.savePreferences();
        this.renderApps();
        this.showToast(`Switched to ${this.viewMode} view`);
    }

    toggleCategoryGrouping() {
        this.groupByCategory = !this.groupByCategory;
        this.savePreferences();
        this.renderApps();
        this.showToast(this.groupByCategory ? 'Grouping by category' : 'Ungrouped view');
    }

    renderGroupedApps(apps) {
        const appList = document.getElementById('appList');
        
        if (apps.length === 0) {
            appList.innerHTML = '<div class="empty-state">No applications found</div>';
            return;
        }
        
        const groups = this.categories.groupApps(apps);
        let html = '';
        
        for (const [categoryId, group] of Object.entries(groups)) {
            if (group.apps.length === 0) continue;
            
            html += `
                <div class="category-group" data-category="${categoryId}">
                    <div class="category-header">
                        <span class="category-icon">${group.icon}</span>
                        <span class="category-name">${group.name}</span>
                        <span class="category-count">(${group.apps.length})</span>
                        <button class="category-toggle">▼</button>
                    </div>
                    <div class="category-apps">
                        ${group.apps.map(app => this.renderAppCard(app)).join('')}
                    </div>
                </div>
            `;
        }
        
        appList.innerHTML = html;
        this.attachCardEventHandlers();
        this.attachCategoryHandlers();
    }

    attachCategoryHandlers() {
        document.querySelectorAll('.category-toggle').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const group = e.target.closest('.category-group');
                group.classList.toggle('collapsed');
                e.target.textContent = group.classList.contains('collapsed') ? '▶' : '▼';
            });
        });
    }

    selectAllApps() {
        this.displayedApps.forEach(app => {
            this.selectedApps.add(app.id);
        });
        this.updateSelectionUI();
    }

    deselectAllApps() {
        this.selectedApps.clear();
        this.updateSelectionUI();
    }

    updateSelectionUI() {
        document.querySelectorAll('.app-checkbox').forEach(checkbox => {
            checkbox.checked = this.selectedApps.has(checkbox.dataset.appId);
        });
    }

    async startSelectedApps() {
        if (this.selectedApps.size === 0) {
            this.showToast('No apps selected');
            return;
        }
        
        this.showToast(`Starting ${this.selectedApps.size} app(s)...`);
        for (const appId of this.selectedApps) {
            await this.handleAction(appId, 'start');
        }
    }

    async stopSelectedApps() {
        if (this.selectedApps.size === 0) {
            this.showToast('No apps selected');
            return;
        }
        
        this.showToast(`Stopping ${this.selectedApps.size} app(s)...`);
        for (const appId of this.selectedApps) {
            await this.handleAction(appId, 'stop');
        }
    }

    async startAllApps() {
        const apps = this.registry.getApps();
        this.showToast(`Starting all ${apps.length} apps...`);
        for (const app of apps) {
            await this.handleAction(app.id, 'start');
        }
    }

    async stopAllApps() {
        const apps = this.registry.getApps();
        this.showToast(`Stopping all ${apps.length} apps...`);
        for (const app of apps) {
            await this.handleAction(app.id, 'stop');
        }
    }

    exportAppList() {
        const data = this.registry.exportJSON();
        const blob = new Blob([data], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'app_registry_export.json';
        a.click();
        URL.revokeObjectURL(url);
        this.showToast('App list exported');
    }
}

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    new AppManager();
});