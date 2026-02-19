# Project Timer MCP Server

A simple MCP (Model Context Protocol) server that lets Claude Code track how long you spend on tasks. Start a timer when you begin work, stop it when you're done, and get summaries of where your time went.


# Installation

```bash
npm install
```

Add to `~/.claude/claude_code_config.json`:

```json
{
  "mcpServers": {
    "project-timer": {
      "command": "node",
      "args": ["/absolute/path/to/my-first-mcp/index.js"]
    }
  }
}
```

Restart Claude Code to connect.


# Usage Examples

**Start timing a task:**
> "Start a timer for building the login page, project my-app, tagged frontend"

**Stop and see elapsed time:**
> "Stop the login page timer, note: finished basic layout"

**View a summary:**
> "Show me a time summary filtered to the frontend tag"


## Limitations

- Timers are stored in memory — they reset when Claude Code restarts
- Only one timer per task name can run at a time (restarting overwrites the previous one)
- No persistent storage or export functionality
