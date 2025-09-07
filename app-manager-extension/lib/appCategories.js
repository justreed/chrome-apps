/**
 * Application Categories Module
 * Provides categorization and grouping functionality for applications
 */

export class AppCategories {
    constructor() {
        this.categories = {
            'ai-services': {
                name: 'AI Services',
                icon: '🤖',
                color: '#6366f1',
                description: 'AI and machine learning applications',
                keywords: ['ai', 'gpt', 'llm', 'model', 'voice', 'assistant', 'oss']
            },
            'content-platforms': {
                name: 'Content Platforms',
                icon: '📝',
                color: '#10b981',
                description: 'Content management and generation platforms',
                keywords: ['content', 'linkedin', 'business', 'crm']
            },
            'media-generation': {
                name: 'Media Generation',
                icon: '🎬',
                color: '#f59e0b',
                description: 'Image and video generation tools',
                keywords: ['image', 'video', 'text-to', 'generator', 'directml', 'onnx']
            },
            'infrastructure': {
                name: 'Infrastructure',
                icon: '🔧',
                color: '#ef4444',
                description: 'Backend services and infrastructure',
                keywords: ['gateway', 'api', 'server', 'backend', 'docker']
            },
            'security': {
                name: 'Security',
                icon: '🔐',
                color: '#8b5cf6',
                description: 'Security and authentication services',
                keywords: ['vault', 'warden', 'password', 'auth', 'security']
            },
            'health-wellness': {
                name: 'Health & Wellness',
                icon: '💚',
                color: '#14b8a6',
                description: 'Health and wellness applications',
                keywords: ['health', 'wellness', 'crm', 'fitness']
            },
            'communication': {
                name: 'Communication',
                icon: '📞',
                color: '#ec4899',
                description: 'Communication and messaging tools',
                keywords: ['phone', 'call', 'voice', 'chat', 'message']
            },
            'development': {
                name: 'Development Tools',
                icon: '💻',
                color: '#64748b',
                description: 'Development and testing tools',
                keywords: ['test', 'debug', 'dev', 'development', 'tool']
            },
            'other': {
                name: 'Other',
                icon: '📦',
                color: '#94a3b8',
                description: 'Uncategorized applications',
                keywords: []
            }
        };
        
        this.customGroups = this.loadCustomGroups();
    }

    /**
     * Categorize an application based on its properties
     */
    categorizeApp(app) {
        const searchText = `${app.name} ${app.description} ${app.type || ''}`.toLowerCase();
        
        // Check custom groups first
        for (const [groupId, group] of Object.entries(this.customGroups)) {
            if (group.appIds && group.appIds.includes(app.id)) {
                return groupId;
            }
        }
        
        // Auto-categorize based on keywords
        let bestMatch = null;
        let bestScore = 0;
        
        for (const [categoryId, category] of Object.entries(this.categories)) {
            if (categoryId === 'other') continue;
            
            let score = 0;
            for (const keyword of category.keywords) {
                if (searchText.includes(keyword)) {
                    score += keyword.length; // Longer matches score higher
                }
            }
            
            if (score > bestScore) {
                bestScore = score;
                bestMatch = categoryId;
            }
        }
        
        return bestMatch || 'other';
    }

    /**
     * Group applications by category
     */
    groupApps(apps) {
        const groups = {};
        
        // Initialize all categories
        for (const categoryId of Object.keys(this.categories)) {
            groups[categoryId] = {
                ...this.categories[categoryId],
                apps: []
            };
        }
        
        // Add custom groups
        for (const [groupId, group] of Object.entries(this.customGroups)) {
            groups[groupId] = {
                ...group,
                apps: []
            };
        }
        
        // Categorize each app
        for (const app of apps) {
            const category = this.categorizeApp(app);
            if (groups[category]) {
                groups[category].apps.push(app);
            } else {
                groups.other.apps.push(app);
            }
        }
        
        // Remove empty groups (except 'other')
        for (const categoryId of Object.keys(groups)) {
            if (categoryId !== 'other' && groups[categoryId].apps.length === 0) {
                delete groups[categoryId];
            }
        }
        
        return groups;
    }

    /**
     * Create a custom group
     */
    createCustomGroup(name, icon, color, appIds = []) {
        const groupId = `custom-${Date.now()}`;
        this.customGroups[groupId] = {
            name,
            icon,
            color,
            description: 'Custom group',
            appIds,
            custom: true
        };
        this.saveCustomGroups();
        return groupId;
    }

    /**
     * Update a custom group
     */
    updateCustomGroup(groupId, updates) {
        if (this.customGroups[groupId]) {
            Object.assign(this.customGroups[groupId], updates);
            this.saveCustomGroups();
            return true;
        }
        return false;
    }

    /**
     * Delete a custom group
     */
    deleteCustomGroup(groupId) {
        if (this.customGroups[groupId]) {
            delete this.customGroups[groupId];
            this.saveCustomGroups();
            return true;
        }
        return false;
    }

    /**
     * Add app to custom group
     */
    addAppToGroup(groupId, appId) {
        if (this.customGroups[groupId]) {
            if (!this.customGroups[groupId].appIds) {
                this.customGroups[groupId].appIds = [];
            }
            if (!this.customGroups[groupId].appIds.includes(appId)) {
                this.customGroups[groupId].appIds.push(appId);
                this.saveCustomGroups();
            }
            return true;
        }
        return false;
    }

    /**
     * Remove app from custom group
     */
    removeAppFromGroup(groupId, appId) {
        if (this.customGroups[groupId] && this.customGroups[groupId].appIds) {
            const index = this.customGroups[groupId].appIds.indexOf(appId);
            if (index > -1) {
                this.customGroups[groupId].appIds.splice(index, 1);
                this.saveCustomGroups();
                return true;
            }
        }
        return false;
    }

    /**
     * Get category info
     */
    getCategoryInfo(categoryId) {
        return this.categories[categoryId] || this.customGroups[categoryId] || null;
    }

    /**
     * Get all categories including custom groups
     */
    getAllCategories() {
        return {
            ...this.categories,
            ...this.customGroups
        };
    }

    /**
     * Load custom groups from storage
     */
    async loadCustomGroups() {
        try {
            const result = await chrome.storage.local.get('customGroups');
            return result.customGroups || {};
        } catch (error) {
            console.error('Failed to load custom groups:', error);
            return {};
        }
    }

    /**
     * Save custom groups to storage
     */
    async saveCustomGroups() {
        try {
            await chrome.storage.local.set({ customGroups: this.customGroups });
        } catch (error) {
            console.error('Failed to save custom groups:', error);
        }
    }

    /**
     * Get suggested groups for an app
     */
    getSuggestedGroups(app) {
        const suggestions = [];
        const searchText = `${app.name} ${app.description} ${app.type || ''}`.toLowerCase();
        
        for (const [categoryId, category] of Object.entries(this.categories)) {
            if (categoryId === 'other') continue;
            
            let matches = 0;
            for (const keyword of category.keywords) {
                if (searchText.includes(keyword)) {
                    matches++;
                }
            }
            
            if (matches > 0) {
                suggestions.push({
                    id: categoryId,
                    name: category.name,
                    confidence: matches / category.keywords.length
                });
            }
        }
        
        return suggestions.sort((a, b) => b.confidence - a.confidence);
    }
}