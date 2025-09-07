/**
 * Status Checker Module
 * Checks if applications are running using various methods
 */

export class StatusChecker {
    constructor() {
        this.statusCache = new Map();
        this.cacheTimeout = 5000; // 5 seconds cache
    }

    /**
     * Check status of all apps
     */
    async checkAllApps(apps) {
        const statusPromises = apps.map(app => this.checkAppStatus(app));
        const results = await Promise.allSettled(statusPromises);
        
        const statusMap = {};
        results.forEach((result, index) => {
            const app = apps[index];
            statusMap[app.id] = result.status === 'fulfilled' ? result.value : 'unknown';
        });
        
        return statusMap;
    }

    /**
     * Check status of a single app
     */
    async checkAppStatus(app) {
        try {
            // Check cache first
            const cached = this.getCachedStatus(app.id);
            if (cached !== null) {
                return cached;
            }

            let status = 'unknown';

            // Different checks based on app type
            if (app.type === 'docker') {
                status = await this.checkDockerStatus(app);
            } else if (app.local_ports && app.local_ports.length > 0) {
                status = await this.checkPortStatus(app.local_ports);
            } else if (app.run_commands && app.run_commands.status) {
                status = await this.checkCommandStatus(app);
            }

            // Cache the result
            this.setCachedStatus(app.id, status);
            return status;
        } catch (error) {
            console.error(`Error checking status for ${app.id}:`, error);
            return 'unknown';
        }
    }

    /**
     * Check Docker container status
     */
    async checkDockerStatus(app) {
        if (!app.container_name) return 'unknown';

        try {
            const response = await chrome.runtime.sendMessage({
                action: 'executeCommand',
                command: `docker ps --format "table {{.Names}}\\t{{.Status}}" | grep ^${app.container_name}`,
                type: 'status_check'
            });

            if (response.error) {
                // Container not running
                return 'stopped';
            }

            if (response.output && response.output.includes(app.container_name)) {
                // Check if it's actually running (not restarting, etc.)
                if (response.output.toLowerCase().includes('up')) {
                    return 'running';
                }
            }

            return 'stopped';
        } catch (error) {
            console.error('Docker status check failed:', error);
            return 'unknown';
        }
    }

    /**
     * Check if ports are listening
     */
    async checkPortStatus(ports) {
        try {
            // Try to fetch from one of the ports
            const port = Array.isArray(ports) ? ports[0] : ports;
            
            const response = await chrome.runtime.sendMessage({
                action: 'checkPort',
                port: port
            });

            if (response.error) {
                return 'stopped';
            }

            return response.isOpen ? 'running' : 'stopped';
        } catch (error) {
            console.error('Port status check failed:', error);
            return 'unknown';
        }
    }

    /**
     * Check status using custom command
     */
    async checkCommandStatus(app) {
        if (!app.run_commands || !app.run_commands.status) {
            return 'unknown';
        }

        try {
            const response = await chrome.runtime.sendMessage({
                action: 'executeCommand',
                command: app.run_commands.status,
                type: 'status_check'
            });

            if (response.error) {
                return 'stopped';
            }

            // If command succeeds and has output, assume running
            if (response.output) {
                return 'running';
            }

            return 'stopped';
        } catch (error) {
            console.error('Command status check failed:', error);
            return 'unknown';
        }
    }

    /**
     * Get cached status if available and not expired
     */
    getCachedStatus(appId) {
        const cached = this.statusCache.get(appId);
        if (cached && (Date.now() - cached.timestamp < this.cacheTimeout)) {
            return cached.status;
        }
        return null;
    }

    /**
     * Set cached status
     */
    setCachedStatus(appId, status) {
        this.statusCache.set(appId, {
            status: status,
            timestamp: Date.now()
        });
    }

    /**
     * Clear status cache
     */
    clearCache() {
        this.statusCache.clear();
    }

    /**
     * Force refresh status for specific app
     */
    async refreshAppStatus(app) {
        // Remove from cache first
        this.statusCache.delete(app.id);
        // Then check status
        return await this.checkAppStatus(app);
    }

    /**
     * Check if a URL is accessible
     */
    async checkUrlStatus(url) {
        try {
            const response = await fetch(url, {
                method: 'HEAD',
                mode: 'no-cors',
                cache: 'no-cache'
            });
            return true;
        } catch (error) {
            return false;
        }
    }

    /**
     * Get status color for UI
     */
    getStatusColor(status) {
        switch (status) {
            case 'running':
                return '#4caf50';
            case 'stopped':
                return '#f44336';
            case 'unknown':
            default:
                return '#9e9e9e';
        }
    }

    /**
     * Get status icon for UI
     */
    getStatusIcon(status) {
        switch (status) {
            case 'running':
                return '✓';
            case 'stopped':
                return '✗';
            case 'unknown':
            default:
                return '?';
        }
    }
}