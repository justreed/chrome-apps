/**
 * Terminal Session Manager
 * Manages terminal sessions per Chrome tab with linking/unlinking capability
 */

export class TerminalSessionManager {
    constructor() {
        this.sessions = new Map(); // tabId -> terminal sessions
        this.activeTabId = null;
        this.isLinkedToTabs = true; // Default: linked to tabs
        this.globalSession = null; // Used when unlinked
        this.maxTerminalsPerTab = 10;
        
        this.init();
    }

    async init() {
        // Load saved state
        await this.loadState();
        
        // Listen for tab changes
        this.setupTabListeners();
        
        // Get current tab
        const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (activeTab) {
            this.activeTabId = activeTab.id;
        }
    }

    setupTabListeners() {
        // Tab activation change
        chrome.tabs.onActivated.addListener(async (activeInfo) => {
            if (this.isLinkedToTabs) {
                await this.switchToTab(activeInfo.tabId);
            }
        });

        // Tab removal
        chrome.tabs.onRemoved.addListener((tabId) => {
            if (this.isLinkedToTabs) {
                this.cleanupTabSession(tabId);
            }
        });

        // Tab update (URL change)
        chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
            if (changeInfo.url && this.isLinkedToTabs) {
                // Optionally preserve or reset terminals on URL change
                this.handleUrlChange(tabId, changeInfo.url);
            }
        });

        // Window focus change
        chrome.windows.onFocusChanged.addListener(async (windowId) => {
            if (windowId !== chrome.windows.WINDOW_ID_NONE) {
                const [activeTab] = await chrome.tabs.query({ active: true, windowId });
                if (activeTab && this.isLinkedToTabs) {
                    await this.switchToTab(activeTab.id);
                }
            }
        });
    }

    /**
     * Get or create session for a tab
     */
    getTabSession(tabId) {
        if (!this.isLinkedToTabs) {
            // Use global session when unlinked
            if (!this.globalSession) {
                this.globalSession = this.createNewSession('global');
            }
            return this.globalSession;
        }

        if (!this.sessions.has(tabId)) {
            this.sessions.set(tabId, this.createNewSession(tabId));
        }
        return this.sessions.get(tabId);
    }

    /**
     * Create a new terminal session
     */
    createNewSession(identifier) {
        return {
            id: identifier,
            terminals: [],
            activeTerminalId: null,
            metadata: {
                createdAt: Date.now(),
                lastAccessed: Date.now(),
                url: null,
                title: null
            }
        };
    }

    /**
     * Add a terminal to current session
     */
    addTerminal(terminalConfig = {}) {
        const session = this.getCurrentSession();
        
        if (session.terminals.length >= this.maxTerminalsPerTab) {
            throw new Error(`Maximum ${this.maxTerminalsPerTab} terminals per tab`);
        }

        const terminal = {
            id: `term-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            name: terminalConfig.name || `Terminal ${session.terminals.length + 1}`,
            type: terminalConfig.type || 'bash',
            cwd: terminalConfig.cwd || null,
            history: [],
            scrollback: [],
            environment: terminalConfig.env || {},
            size: {
                cols: 65, // Sidebar width
                rows: 51
            },
            state: 'active',
            createdAt: Date.now()
        };

        session.terminals.push(terminal);
        session.activeTerminalId = terminal.id;
        
        this.saveState();
        return terminal;
    }

    /**
     * Remove a terminal
     */
    removeTerminal(terminalId) {
        const session = this.getCurrentSession();
        const index = session.terminals.findIndex(t => t.id === terminalId);
        
        if (index !== -1) {
            session.terminals.splice(index, 1);
            
            // Update active terminal if needed
            if (session.activeTerminalId === terminalId) {
                session.activeTerminalId = session.terminals[0]?.id || null;
            }
            
            this.saveState();
            return true;
        }
        return false;
    }

    /**
     * Switch to a different tab's session
     */
    async switchToTab(tabId) {
        this.activeTabId = tabId;
        
        // Get tab info for metadata
        try {
            const tab = await chrome.tabs.get(tabId);
            const session = this.getTabSession(tabId);
            
            session.metadata.url = tab.url;
            session.metadata.title = tab.title;
            session.metadata.lastAccessed = Date.now();
            
            this.saveState();
            
            // Emit event for UI update
            this.emitSessionChange(session);
        } catch (error) {
            console.error('Failed to switch tab:', error);
        }
    }

    /**
     * Toggle tab linking
     */
    toggleTabLinking() {
        this.isLinkedToTabs = !this.isLinkedToTabs;
        
        if (!this.isLinkedToTabs) {
            // Switch to global session
            this.emitSessionChange(this.getTabSession('global'));
        } else {
            // Switch back to current tab's session
            this.emitSessionChange(this.getTabSession(this.activeTabId));
        }
        
        this.saveState();
        return this.isLinkedToTabs;
    }

    /**
     * Get current session
     */
    getCurrentSession() {
        if (!this.isLinkedToTabs) {
            return this.getTabSession('global');
        }
        return this.getTabSession(this.activeTabId);
    }

    /**
     * Get all sessions
     */
    getAllSessions() {
        const sessions = [];
        
        // Add tab sessions
        for (const [tabId, session] of this.sessions) {
            sessions.push({
                ...session,
                isActive: tabId === this.activeTabId,
                isGlobal: false
            });
        }
        
        // Add global session if it exists
        if (this.globalSession) {
            sessions.push({
                ...this.globalSession,
                isActive: !this.isLinkedToTabs,
                isGlobal: true
            });
        }
        
        return sessions;
    }

    /**
     * Clean up old sessions
     */
    cleanupOldSessions(maxAge = 24 * 60 * 60 * 1000) { // 24 hours
        const now = Date.now();
        const tabIdsToRemove = [];
        
        for (const [tabId, session] of this.sessions) {
            if (now - session.metadata.lastAccessed > maxAge) {
                tabIdsToRemove.push(tabId);
            }
        }
        
        tabIdsToRemove.forEach(tabId => {
            this.sessions.delete(tabId);
        });
        
        if (tabIdsToRemove.length > 0) {
            this.saveState();
        }
        
        return tabIdsToRemove.length;
    }

    /**
     * Clean up session for removed tab
     */
    cleanupTabSession(tabId) {
        if (this.sessions.has(tabId)) {
            // Optionally save terminal history before deletion
            const session = this.sessions.get(tabId);
            this.archiveSession(session);
            
            this.sessions.delete(tabId);
            this.saveState();
        }
    }

    /**
     * Archive session for later retrieval
     */
    async archiveSession(session) {
        try {
            const archives = await chrome.storage.local.get('terminalArchives') || {};
            const archiveList = archives.terminalArchives || [];
            
            // Keep only last 50 archives
            if (archiveList.length >= 50) {
                archiveList.shift();
            }
            
            archiveList.push({
                ...session,
                archivedAt: Date.now()
            });
            
            await chrome.storage.local.set({ terminalArchives: archiveList });
        } catch (error) {
            console.error('Failed to archive session:', error);
        }
    }

    /**
     * Handle URL change in tab
     */
    handleUrlChange(tabId, newUrl) {
        const session = this.sessions.get(tabId);
        if (session) {
            // Store previous URL in history
            if (session.metadata.url && session.metadata.url !== newUrl) {
                if (!session.metadata.urlHistory) {
                    session.metadata.urlHistory = [];
                }
                session.metadata.urlHistory.push({
                    url: session.metadata.url,
                    timestamp: Date.now()
                });
                
                // Keep only last 10 URLs
                if (session.metadata.urlHistory.length > 10) {
                    session.metadata.urlHistory.shift();
                }
            }
            
            session.metadata.url = newUrl;
            this.saveState();
        }
    }

    /**
     * Save state to Chrome storage
     */
    async saveState() {
        try {
            // Convert Map to object for storage
            const sessionsObj = {};
            for (const [key, value] of this.sessions) {
                sessionsObj[key] = value;
            }
            
            await chrome.storage.local.set({
                terminalSessions: sessionsObj,
                globalSession: this.globalSession,
                isLinkedToTabs: this.isLinkedToTabs,
                activeTabId: this.activeTabId
            });
        } catch (error) {
            console.error('Failed to save terminal state:', error);
        }
    }

    /**
     * Load state from Chrome storage
     */
    async loadState() {
        try {
            const data = await chrome.storage.local.get([
                'terminalSessions',
                'globalSession',
                'isLinkedToTabs',
                'activeTabId'
            ]);
            
            if (data.terminalSessions) {
                // Convert object back to Map
                this.sessions = new Map(Object.entries(data.terminalSessions));
            }
            
            if (data.globalSession) {
                this.globalSession = data.globalSession;
            }
            
            if (data.isLinkedToTabs !== undefined) {
                this.isLinkedToTabs = data.isLinkedToTabs;
            }
            
            if (data.activeTabId) {
                this.activeTabId = data.activeTabId;
            }
        } catch (error) {
            console.error('Failed to load terminal state:', error);
        }
    }

    /**
     * Emit session change event
     */
    emitSessionChange(session) {
        // Send message to UI components
        chrome.runtime.sendMessage({
            type: 'sessionChanged',
            session: session
        }).catch(() => {
            // Ignore errors if no listeners
        });
    }

    /**
     * Get terminal by ID
     */
    getTerminal(terminalId) {
        for (const session of this.sessions.values()) {
            const terminal = session.terminals.find(t => t.id === terminalId);
            if (terminal) return terminal;
        }
        
        if (this.globalSession) {
            const terminal = this.globalSession.terminals.find(t => t.id === terminalId);
            if (terminal) return terminal;
        }
        
        return null;
    }

    /**
     * Update terminal data
     */
    updateTerminal(terminalId, updates) {
        const terminal = this.getTerminal(terminalId);
        if (terminal) {
            Object.assign(terminal, updates);
            this.saveState();
            return true;
        }
        return false;
    }

    /**
     * Clear all sessions
     */
    clearAllSessions() {
        this.sessions.clear();
        this.globalSession = null;
        this.saveState();
    }

    /**
     * Export sessions for backup
     */
    exportSessions() {
        return {
            sessions: Array.from(this.sessions.entries()),
            globalSession: this.globalSession,
            isLinkedToTabs: this.isLinkedToTabs,
            exportedAt: Date.now()
        };
    }

    /**
     * Import sessions from backup
     */
    importSessions(data) {
        if (data.sessions) {
            this.sessions = new Map(data.sessions);
        }
        if (data.globalSession) {
            this.globalSession = data.globalSession;
        }
        if (data.isLinkedToTabs !== undefined) {
            this.isLinkedToTabs = data.isLinkedToTabs;
        }
        this.saveState();
    }
}