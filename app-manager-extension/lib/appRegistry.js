/**
 * App Registry Manager
 * Handles loading and parsing app_register.json with exception handling
 */

export class AppRegistry {
    constructor() {
        this.apps = {};
        this.portRegistry = {};
        this.metadata = {};
        this.filePath = 'C:/Users/justi/code/app_register.json'; // Updated to parent folder
        this.lastError = null;
    }

    /**
     * Load and parse the app registry file
     */
    async load() {
        try {
            // Request the file through the background script
            const response = await chrome.runtime.sendMessage({
                action: 'loadRegistry',
                filePath: this.filePath
            });

            if (response.error) {
                throw new Error(response.error);
            }

            if (response.data) {
                this.parseRegistry(response.data);
                this.lastError = null;
                return true;
            }
        } catch (error) {
            this.lastError = error.message;
            console.error('Failed to load registry:', error);
            
            // Load default structure if file doesn't exist
            this.loadDefault();
            return false;
        }
    }

    /**
     * Parse the registry JSON data with exception handling
     */
    parseRegistry(data) {
        try {
            const registry = typeof data === 'string' ? JSON.parse(data) : data;
            
            this.apps = registry.applications || {};
            // Handle new structure with port_allocation instead of port_registry
            this.portRegistry = registry.port_allocation || registry.port_registry || {};
            this.metadata = registry.registry_info || registry.metadata || {};
            
            // Normalize app data to handle missing attributes
            Object.keys(this.apps).forEach(appId => {
                this.apps[appId] = this.normalizeApp(appId, this.apps[appId]);
            });
        } catch (error) {
            console.error('Failed to parse registry:', error);
            this.lastError = 'Invalid JSON format';
            this.loadDefault();
        }
    }

    /**
     * Normalize app data with default values for missing attributes
     */
    normalizeApp(appId, app) {
        // Handle both old and new structure
        const ports = [];
        if (app.port) ports.push(app.port);
        if (app.local_ports) ports.push(...app.local_ports);
        
        // Adapt run_command to run_commands structure
        let runCommands = app.run_commands || {};
        if (app.run_command && !runCommands.start) {
            runCommands.start = app.run_command;
        }
        
        // Extract stop command from run_command if it contains process kill
        if (app.run_command && app.run_command.includes('python')) {
            runCommands.stop = 'taskkill /IM python.exe /F';
        }
        
        // Extract project folder from path
        let projectFolder = '';
        if (app.path) {
            // Extract folder name from path like "image-to-video/app.py" or "content-business/main.py"
            const pathParts = app.path.split('/');
            if (pathParts.length > 1) {
                projectFolder = pathParts[0];
            }
        } else if (app.run_command) {
            // Try to extract from run_command like "cd /c/Users/justi/code/image-to-video"
            const cdMatch = app.run_command.match(/cd\s+(?:\/c\/Users\/justi\/code\/|~\/code\/)([^\/\s&]+)/);
            if (cdMatch) {
                projectFolder = cdMatch[1];
            }
        }
        
        // Build normalized app object with only necessary fields
        const normalizedApp = {
            id: appId,
            name: app.name || appId,
            description: app.description || '',
            type: app.type || 'process', // Default to process for non-docker apps
            container_name: app.container_name || null,
            local_ports: ports,
            run_commands: runCommands,
            docker_config: app.docker_config || null,
            data_location: app.data_location || app.path || null,
            web_interface: app.web_interface || app.url || null,
            cli_tool: app.cli_tool || null,
            auto_start: app.auto_start || { enabled: false },
            project_folder: projectFolder,
            path: app.path || null,
            status: app.status || 'unknown',
            api_docs: app.api_docs || null,
            features: app.features || null,
            log_path: app.log_path || app.logs_path || null,
            test_command: app.test_command || null
        };
        
        // Only include essential additional fields, not everything
        if (app.demo_accounts) {
            normalizedApp.demo_accounts = app.demo_accounts;
        }
        if (app.dependencies) {
            normalizedApp.dependencies = app.dependencies;
        }
        
        return normalizedApp;
    }

    /**
     * Load default empty structure
     */
    loadDefault() {
        this.apps = {};
        this.portRegistry = {};
        this.metadata = {
            last_updated: new Date().toISOString(),
            version: '1.0.0'
        };
    }

    /**
     * Get all applications
     */
    getApps() {
        return Object.values(this.apps);
    }

    /**
     * Get app by ID
     */
    getApp(appId) {
        return this.apps[appId];
    }

    /**
     * Get apps by port
     */
    getAppsByPort(port) {
        const appId = this.portRegistry[port];
        return appId ? this.apps[appId] : null;
    }

    /**
     * Get apps by type
     */
    getAppsByType(type) {
        return this.getApps().filter(app => app.type === type);
    }

    /**
     * Update app status
     */
    updateAppStatus(appId, status) {
        if (this.apps[appId]) {
            this.apps[appId].status = status;
        }
    }

    /**
     * Get available commands for an app
     */
    getAppCommands(appId) {
        const app = this.apps[appId];
        if (!app || !app.run_commands) return {};
        
        // Filter out empty or null commands
        const commands = {};
        Object.entries(app.run_commands).forEach(([key, value]) => {
            if (value) commands[key] = value;
        });
        
        return commands;
    }

    /**
     * Check if app has a specific attribute
     */
    hasAttribute(appId, attribute) {
        const app = this.apps[appId];
        if (!app) return false;
        
        return app[attribute] !== undefined && app[attribute] !== null;
    }

    /**
     * Get all unique attributes across all apps
     */
    getAllAttributes() {
        const attributes = new Set();
        
        Object.values(this.apps).forEach(app => {
            Object.keys(app).forEach(key => {
                if (key !== 'id' && key !== 'status') {
                    attributes.add(key);
                }
            });
        });
        
        return Array.from(attributes).sort();
    }

    /**
     * Export registry as JSON
     */
    exportJSON() {
        return JSON.stringify({
            applications: this.apps,
            port_registry: this.portRegistry,
            metadata: this.metadata
        }, null, 2);
    }
}