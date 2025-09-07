/**
 * Command Runner Module
 * Executes app commands through native messaging or other methods
 */

export class CommandRunner {
    constructor() {
        this.nativeHostName = 'com.appmanager.host';
        this.commandQueue = [];
        this.isExecuting = false;
        this.commandHistory = [];
        this.maxHistorySize = 50;
    }

    /**
     * Execute a command for an app
     */
    async executeCommand(app, commandType, options = {}) {
        const command = app.run_commands?.[commandType];
        
        if (!command) {
            throw new Error(`Command '${commandType}' not found for app '${app.name}'`);
        }

        // Add to history
        this.addToHistory({
            appId: app.id,
            appName: app.name,
            commandType,
            command,
            timestamp: Date.now()
        });

        try {
            // Different execution methods based on command type and app type
            if (options.useNativeHost !== false) {
                return await this.executeViaNativeHost(command, app, commandType);
            } else {
                return await this.executeViaBackground(command, app, commandType);
            }
        } catch (error) {
            console.error(`Failed to execute ${commandType} for ${app.name}:`, error);
            throw error;
        }
    }

    /**
     * Execute command via native messaging host
     */
    async executeViaNativeHost(command, app, commandType) {
        try {
            const response = await chrome.runtime.sendNativeMessage(
                this.nativeHostName,
                {
                    action: 'execute',
                    command: command,
                    appId: app.id,
                    commandType: commandType
                }
            );

            if (response.error) {
                throw new Error(response.error);
            }

            return {
                success: true,
                output: response.output || '',
                exitCode: response.exitCode || 0
            };
        } catch (error) {
            // Fallback to background script if native host fails
            console.warn('Native host failed, falling back to background script:', error);
            return await this.executeViaBackground(command, app, commandType);
        }
    }

    /**
     * Execute command via background script
     */
    async executeViaBackground(command, app, commandType) {
        const response = await chrome.runtime.sendMessage({
            action: 'executeCommand',
            command: command,
            appId: app.id,
            commandType: commandType
        });

        if (response.error) {
            throw new Error(response.error);
        }

        return {
            success: true,
            output: response.output || '',
            exitCode: response.exitCode || 0
        };
    }

    /**
     * Execute multiple commands in sequence
     */
    async executeSequence(app, commandTypes) {
        const results = [];
        
        for (const commandType of commandTypes) {
            try {
                const result = await this.executeCommand(app, commandType);
                results.push({ commandType, ...result });
                
                // Stop on error unless specified otherwise
                if (!result.success) {
                    break;
                }
            } catch (error) {
                results.push({
                    commandType,
                    success: false,
                    error: error.message
                });
                break;
            }
        }
        
        return results;
    }

    /**
     * Start an app
     */
    async startApp(app) {
        // Try start command first, then fallback to docker start if applicable
        if (app.run_commands?.start) {
            return await this.executeCommand(app, 'start');
        } else if (app.type === 'docker' && app.container_name) {
            const dockerCommand = `docker start ${app.container_name}`;
            return await this.executeViaBackground(dockerCommand, app, 'start');
        } else {
            throw new Error(`No start command available for ${app.name}`);
        }
    }

    /**
     * Stop an app
     */
    async stopApp(app) {
        if (app.run_commands?.stop) {
            return await this.executeCommand(app, 'stop');
        } else if (app.type === 'docker' && app.container_name) {
            const dockerCommand = `docker stop ${app.container_name}`;
            return await this.executeViaBackground(dockerCommand, app, 'stop');
        } else {
            throw new Error(`No stop command available for ${app.name}`);
        }
    }

    /**
     * Restart an app
     */
    async restartApp(app) {
        if (app.run_commands?.restart) {
            return await this.executeCommand(app, 'restart');
        } else {
            // Stop then start
            await this.stopApp(app);
            await new Promise(resolve => setTimeout(resolve, 2000)); // Wait 2 seconds
            return await this.startApp(app);
        }
    }

    /**
     * Get logs for an app
     */
    async getAppLogs(app, options = {}) {
        const { lines = 100, follow = false } = options;
        
        if (app.run_commands?.logs) {
            return await this.executeCommand(app, 'logs');
        } else if (app.type === 'docker' && app.container_name) {
            const dockerCommand = follow 
                ? `docker logs -f ${app.container_name}`
                : `docker logs --tail ${lines} ${app.container_name}`;
            return await this.executeViaBackground(dockerCommand, app, 'logs');
        } else {
            throw new Error(`No logs command available for ${app.name}`);
        }
    }

    /**
     * Open app's web interface
     */
    async openWebInterface(app) {
        if (!app.web_interface) {
            throw new Error(`No web interface URL for ${app.name}`);
        }

        try {
            await chrome.tabs.create({ url: app.web_interface });
            return { success: true };
        } catch (error) {
            throw new Error(`Failed to open web interface: ${error.message}`);
        }
    }

    /**
     * Validate command before execution
     */
    validateCommand(command) {
        // Security checks
        const dangerousPatterns = [
            /rm\s+-rf\s+\//,  // rm -rf /
            /format\s+c:/i,    // format c:
            /del\s+\/s\s+\/q/i, // del /s /q
            />\/dev\/sda/,     // Write to disk device
            /dd\s+if=.*of=\/dev\//  // dd to device
        ];

        for (const pattern of dangerousPatterns) {
            if (pattern.test(command)) {
                throw new Error('Command contains potentially dangerous operations');
            }
        }

        return true;
    }

    /**
     * Parse command output
     */
    parseOutput(output, commandType) {
        // Clean and format output based on command type
        let parsed = output;

        if (commandType === 'status') {
            // Extract relevant status information
            if (output.includes('running') || output.includes('Up')) {
                parsed = 'Running';
            } else if (output.includes('stopped') || output.includes('Exited')) {
                parsed = 'Stopped';
            } else {
                parsed = 'Unknown';
            }
        } else if (commandType === 'logs') {
            // Limit log output and format
            const lines = output.split('\n');
            if (lines.length > 100) {
                parsed = lines.slice(-100).join('\n');
            }
        }

        return parsed;
    }

    /**
     * Add command to history
     */
    addToHistory(entry) {
        this.commandHistory.unshift(entry);
        if (this.commandHistory.length > this.maxHistorySize) {
            this.commandHistory = this.commandHistory.slice(0, this.maxHistorySize);
        }
    }

    /**
     * Get command history
     */
    getHistory(appId = null) {
        if (appId) {
            return this.commandHistory.filter(entry => entry.appId === appId);
        }
        return this.commandHistory;
    }

    /**
     * Clear command history
     */
    clearHistory() {
        this.commandHistory = [];
    }

    /**
     * Check if native host is available
     */
    async checkNativeHost() {
        try {
            const response = await chrome.runtime.sendNativeMessage(
                this.nativeHostName,
                { action: 'ping' }
            );
            return response && response.status === 'ok';
        } catch (error) {
            return false;
        }
    }
}