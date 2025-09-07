/**
 * Theme Manager Module
 * Handles dark/light theme switching with system preference support
 */

export class ThemeManager {
    constructor() {
        this.currentTheme = 'light';
        this.systemPreference = window.matchMedia('(prefers-color-scheme: dark)');
    }

    async init() {
        // Load saved theme preference
        try {
            const result = await chrome.storage.local.get('theme');
            if (result.theme) {
                this.currentTheme = result.theme;
            } else {
                // Use system preference if no saved preference
                this.currentTheme = this.systemPreference.matches ? 'dark' : 'light';
            }
        } catch (error) {
            console.error('Failed to load theme:', error);
            this.currentTheme = this.systemPreference.matches ? 'dark' : 'light';
        }

        // Apply theme
        this.apply();

        // Listen for system theme changes
        this.systemPreference.addEventListener('change', (e) => {
            if (this.currentTheme === 'system') {
                this.apply();
            }
        });
    }

    apply() {
        // Remove existing theme classes
        document.body.classList.remove('theme-light', 'theme-dark');
        
        // Apply current theme
        document.body.classList.add(`theme-${this.currentTheme}`);
        
        // Update theme color meta tag if in side panel
        if (window.innerWidth > 500) {
            this.updateThemeColor();
        }
    }

    toggle() {
        this.currentTheme = this.currentTheme === 'light' ? 'dark' : 'light';
        this.apply();
        this.save();
    }

    setTheme(theme) {
        if (['light', 'dark', 'system'].includes(theme)) {
            this.currentTheme = theme;
            this.apply();
            this.save();
        }
    }

    async save() {
        try {
            await chrome.storage.local.set({ theme: this.currentTheme });
        } catch (error) {
            console.error('Failed to save theme:', error);
        }
    }

    updateThemeColor() {
        // Update browser theme color for better integration
        const colors = {
            light: '#ffffff',
            dark: '#1e1e1e'
        };
        
        let metaThemeColor = document.querySelector('meta[name="theme-color"]');
        if (!metaThemeColor) {
            metaThemeColor = document.createElement('meta');
            metaThemeColor.name = 'theme-color';
            document.head.appendChild(metaThemeColor);
        }
        metaThemeColor.content = colors[this.currentTheme];
    }

    getTheme() {
        return this.currentTheme;
    }

    isDark() {
        return this.currentTheme === 'dark' || 
               (this.currentTheme === 'system' && this.systemPreference.matches);
    }
}