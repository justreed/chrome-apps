/**
 * Search Engine Module
 * Provides robust search functionality across all app attributes
 */

export class SearchEngine {
    constructor() {
        this.searchHistory = [];
        this.maxHistorySize = 10;
        this.loadSearchHistory();
    }

    /**
     * Search apps by query across all attributes with prioritized matching
     */
    searchApps(apps, query, options = {}) {
        if (!query || query.trim() === '') {
            return apps;
        }

        const searchTerm = query.toLowerCase().trim();
        this.addToHistory(searchTerm);

        // Default options
        const { 
            fuzzy = true, 
            highlightMatches = true,
            searchFields = null // null means search all fields
        } = options;

        // Score and filter apps based on match relevance
        const scoredApps = apps.map(app => {
            const score = this.scoreApp(app, searchTerm, searchFields, fuzzy);
            return { app, score };
        })
        .filter(item => item.score > 0)
        .sort((a, b) => b.score - a.score) // Sort by score descending
        .map(item => item.app);

        if (highlightMatches) {
            return this.highlightResults(scoredApps, searchTerm);
        }

        return scoredApps;
    }

    /**
     * Score app based on match relevance
     * Higher scores for title/name matches, lower for description/other fields
     */
    scoreApp(app, searchTerm, searchFields, fuzzy) {
        let maxScore = 0;
        const fieldsToSearch = searchFields || this.getAllSearchableFields(app);
        
        for (const field of fieldsToSearch) {
            const value = this.getNestedValue(app, field);
            if (value && this.matchValue(value, searchTerm, fuzzy)) {
                // Calculate score based on field priority
                let score = 1; // Base score for any match
                
                // Prioritize name/title matches
                if (field === 'name' || field === 'title') {
                    const stringValue = this.valueToString(value).toLowerCase();
                    if (stringValue === searchTerm) {
                        score = 100; // Exact name match
                    } else if (stringValue.startsWith(searchTerm)) {
                        score = 80; // Name starts with search term
                    } else {
                        score = 60; // Name contains search term
                    }
                } else if (field === 'id') {
                    score = 40; // ID match
                } else if (field === 'description') {
                    score = 20; // Description match
                } else if (field === 'type' || field === 'category') {
                    score = 15; // Type/category match
                } else {
                    score = 5; // Other field match
                }
                
                maxScore = Math.max(maxScore, score);
            }
        }
        
        return maxScore;
    }

    /**
     * Check if app matches search term (legacy method for compatibility)
     */
    matchApp(app, searchTerm, searchFields, fuzzy) {
        const fieldsToSearch = searchFields || this.getAllSearchableFields(app);
        
        for (const field of fieldsToSearch) {
            const value = this.getNestedValue(app, field);
            if (value && this.matchValue(value, searchTerm, fuzzy)) {
                return true;
            }
        }
        
        return false;
    }

    /**
     * Get nested value from object using dot notation
     */
    getNestedValue(obj, path) {
        try {
            return path.split('.').reduce((current, key) => current?.[key], obj);
        } catch (error) {
            return null;
        }
    }

    /**
     * Check if value matches search term
     */
    matchValue(value, searchTerm, fuzzy) {
        if (value === null || value === undefined) {
            return false;
        }

        // Convert to string for searching
        const stringValue = this.valueToString(value).toLowerCase();
        
        if (fuzzy) {
            return this.fuzzyMatch(stringValue, searchTerm);
        } else {
            return stringValue.includes(searchTerm);
        }
    }

    /**
     * Convert any value to searchable string
     */
    valueToString(value) {
        if (typeof value === 'string') {
            return value;
        } else if (typeof value === 'number' || typeof value === 'boolean') {
            return value.toString();
        } else if (Array.isArray(value)) {
            return value.map(v => this.valueToString(v)).join(' ');
        } else if (typeof value === 'object' && value !== null) {
            return Object.entries(value)
                .map(([k, v]) => `${k} ${this.valueToString(v)}`)
                .join(' ');
        }
        return '';
    }

    /**
     * Fuzzy string matching
     */
    fuzzyMatch(str, pattern) {
        if (!pattern) return true;
        
        // Simple fuzzy match: all characters in pattern must appear in order
        let patternIdx = 0;
        for (let i = 0; i < str.length && patternIdx < pattern.length; i++) {
            if (str[i] === pattern[patternIdx]) {
                patternIdx++;
            }
        }
        return patternIdx === pattern.length;
    }

    /**
     * Get all searchable fields from app
     */
    getAllSearchableFields(app, prefix = '') {
        const fields = [];
        
        for (const [key, value] of Object.entries(app)) {
            if (key === 'status') continue; // Skip runtime status
            
            const fieldPath = prefix ? `${prefix}.${key}` : key;
            
            if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
                // Recursively get nested fields
                fields.push(...this.getAllSearchableFields(value, fieldPath));
            } else {
                fields.push(fieldPath);
            }
        }
        
        return fields;
    }

    /**
     * Highlight search matches in results
     */
    highlightResults(apps, searchTerm) {
        // This returns apps with a special __highlights property
        // The UI can use this to highlight matching terms
        return apps.map(app => ({
            ...app,
            __highlights: this.findMatches(app, searchTerm)
        }));
    }

    /**
     * Find all matching positions in app data
     */
    findMatches(app, searchTerm) {
        const matches = [];
        
        const checkValue = (value, path) => {
            const stringValue = this.valueToString(value);
            const lowerValue = stringValue.toLowerCase();
            const index = lowerValue.indexOf(searchTerm);
            
            if (index !== -1) {
                matches.push({
                    path: path,
                    value: stringValue,
                    start: index,
                    end: index + searchTerm.length
                });
            }
        };

        const traverse = (obj, prefix = '') => {
            for (const [key, value] of Object.entries(obj)) {
                if (key === 'status' || key === '__highlights') continue;
                
                const path = prefix ? `${prefix}.${key}` : key;
                
                if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
                    traverse(value, path);
                } else {
                    checkValue(value, path);
                }
            }
        };

        traverse(app);
        return matches;
    }

    /**
     * Filter apps by specific criteria
     */
    filterApps(apps, filters) {
        let filtered = [...apps];

        if (filters.status && filters.status !== 'all') {
            filtered = filtered.filter(app => app.status === filters.status);
        }

        if (filters.type && filters.type !== 'all') {
            filtered = filtered.filter(app => app.type === filters.type);
        }

        if (filters.hasPort) {
            filtered = filtered.filter(app => 
                app.local_ports && app.local_ports.length > 0
            );
        }

        if (filters.hasWebInterface) {
            filtered = filtered.filter(app => 
                app.web_interface !== null && app.web_interface !== undefined
            );
        }

        if (filters.autoStart) {
            filtered = filtered.filter(app => 
                app.auto_start && app.auto_start.enabled
            );
        }

        return filtered;
    }

    /**
     * Sort apps by field
     */
    sortApps(apps, sortBy, direction = 'asc') {
        const sorted = [...apps].sort((a, b) => {
            const aValue = this.getNestedValue(a, sortBy);
            const bValue = this.getNestedValue(b, sortBy);
            
            if (aValue === null || aValue === undefined) return 1;
            if (bValue === null || bValue === undefined) return -1;
            
            if (typeof aValue === 'string') {
                return direction === 'asc' 
                    ? aValue.localeCompare(bValue)
                    : bValue.localeCompare(aValue);
            }
            
            return direction === 'asc'
                ? aValue - bValue
                : bValue - aValue;
        });
        
        return sorted;
    }

    /**
     * Add search term to history
     */
    addToHistory(searchTerm) {
        if (!searchTerm) return;
        
        // Remove if already exists
        const index = this.searchHistory.indexOf(searchTerm);
        if (index > -1) {
            this.searchHistory.splice(index, 1);
        }
        
        // Add to beginning
        this.searchHistory.unshift(searchTerm);
        
        // Limit size
        if (this.searchHistory.length > this.maxHistorySize) {
            this.searchHistory = this.searchHistory.slice(0, this.maxHistorySize);
        }
        
        this.saveSearchHistory();
    }

    /**
     * Get search suggestions based on history and app data
     */
    getSuggestions(apps, partialQuery) {
        const suggestions = new Set();
        
        // Add from history
        this.searchHistory
            .filter(term => term.startsWith(partialQuery.toLowerCase()))
            .forEach(term => suggestions.add(term));
        
        // Add app names
        apps.forEach(app => {
            if (app.name.toLowerCase().startsWith(partialQuery.toLowerCase())) {
                suggestions.add(app.name.toLowerCase());
            }
        });
        
        return Array.from(suggestions).slice(0, 5);
    }

    /**
     * Load search history from storage
     */
    async loadSearchHistory() {
        try {
            const result = await chrome.storage.local.get('searchHistory');
            if (result.searchHistory) {
                this.searchHistory = result.searchHistory;
            }
        } catch (error) {
            console.error('Failed to load search history:', error);
        }
    }

    /**
     * Save search history to storage
     */
    async saveSearchHistory() {
        try {
            await chrome.storage.local.set({ searchHistory: this.searchHistory });
        } catch (error) {
            console.error('Failed to save search history:', error);
        }
    }

    /**
     * Clear search history
     */
    clearHistory() {
        this.searchHistory = [];
        this.saveSearchHistory();
    }
}