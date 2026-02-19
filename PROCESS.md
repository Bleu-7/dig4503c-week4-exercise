# What I Built

A "Project Timer" MCP server with three tools: `start_timer`, `stop_timer`, and `get_summary`. The server tracks time spent on tasks, organizes them by project and tags, and provides filtered summaries. I chose an in-memory design (a `Map` for running timers and an array for history) to keep things simple for a first MCP server. The `get_summary` tool was added after the initial two-tool version to give the server more proper functionality. Previously without it, there was no simple way to look back at any completed work.


# How Claude Code Helped

1. Server Setup:
I described the two tools and their parameters/return values, and Claude Code generated the full `index.js` with `McpServer`, `StdioServerTransport`, and Zod schemas — all wired up correctly on the first pass.

2. Tested Tools Directly:
Claude Code sent test messages straight to the server to check that each tool worked correctly, including edge cases  like stopping a timer that doesn't exist or starting one that's already running. This was faster than testing through the Claude Code chat interface.

3. Incremental Additions:
When I asked for `get_summary`, Claude Code read the existing code, identified that a `history` array was needed, and  added it plus the recording logic in `stop_timer` — without rewriting the whole file.


# Debugging Journey

The initial build went smoothly. The main concern was ensuring `"type": "module"` was in `package.json` since the code uses ES module `import` syntax. Without it, Node.js would throw `ERR_MODULE_NOT_FOUND`. Testing with JSON-RPC over stdin proved to be an effective way to validate all tool behaviors.


## How MCP Works
MCP (Model Context Protocol) is a standard that lets AI assistants like Claude Code connect to external tools. The MCP is comprised of three different components: a host (which in this case would be Claude Code), a client (already built into the host for communication purposes), and a server (containing tools that would offer your AI new coding capabilities). They communicate with each other via the terminal, passing messages back and forth between one another. The server tells Claude Code what tools it offers, and Claude Code calls those tools with the right inputs. Each tool checks that it received valid input before running, then sends back results. The server runs as a background process that Claude Code starts and manages automatically.


## What I'd Do Differently

- Add persistent storage so that previous timer history would persist after restarts.

- Include the `get_summary` tool from the start so that server functionality was complete from the get-go

- Add a new `list_timers` tool that would offer a way to see just the running timers without first needing to generate the full summary
