// =============================================================
// Project Timer — an MCP server for Claude Code
// Tracks how long you spend on different tasks.
//
// Three tools:
//   start_timer  – begin timing a task
//   stop_timer   – stop the current (or a named) task
//   get_summary  – view completed tasks, running timers, and totals
// =============================================================

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

// ---- In-memory store for running timers ----
// Keys are task names, values hold start time + metadata.
const timers = new Map();

// ---- History of completed timers ----
// Each entry records task name, times, elapsed, project, tags, and note.
const history = [];

// ---- Helper: format seconds into a human-readable string ----
function formatElapsed(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);

  const parts = [];
  if (h > 0) parts.push(`${h}h`);
  if (m > 0) parts.push(`${m}m`);
  parts.push(`${s}s`);
  return parts.join(" ");
}

// ---- Create the MCP server ----
const server = new McpServer({
  name: "project-timer",
  version: "1.0.0",
});

// =============================================================
// Tool 1: start_timer
// Starts a new timer for the given task name.
// If a timer is already running, it auto-stops the old one first.
// =============================================================
server.tool(
  "start_timer",
  "Start timing a task. Tracks how long you spend on it until you call stop_timer.",
  {
    // Parameter definitions using Zod schemas
    task_name: z.string().describe("Name of the task to start timing"),
    project: z
      .string()
      .optional()
      .describe("Project name to organize tasks"),
    tags: z
      .array(z.string())
      .optional()
      .describe("Tags for categorizing the task"),
  },
  async ({ task_name, project, tags }) => {
    const now = new Date();
    let warning;

    // If there's already a timer running for this exact task, warn the user
    if (timers.has(task_name)) {
      warning = `Timer for "${task_name}" was already running — it has been restarted.`;
      timers.delete(task_name);
    }

    // Store the new timer
    timers.set(task_name, {
      startTime: now,
      project: project || undefined,
      tags: tags || undefined,
    });

    // Build the response object
    const result = {
      success: true,
      task_name,
      start_time: now.toISOString(),
      start_time_unix: now.getTime(),
      message: `Timer started for "${task_name}" at ${now.toLocaleTimeString()}.`,
    };

    if (project) result.project = project;
    if (tags) result.tags = tags;
    if (warning) result.warning = warning;

    // MCP tools return content as an array of text/image blocks
    return {
      content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
    };
  }
);

// =============================================================
// Tool 2: stop_timer
// Stops a running timer and returns how long it ran.
// If no task_name is given, stops the most recently started timer.
// =============================================================
server.tool(
  "stop_timer",
  "Stop a running task timer and see how long it took.",
  {
    task_name: z
      .string()
      .optional()
      .describe(
        "Name of the task to stop. If omitted, stops the most recently started timer."
      ),
    note: z
      .string()
      .optional()
      .describe("Optional note about what was accomplished"),
  },
  async ({ task_name, note }) => {
    const now = new Date();

    // If no task_name provided, find the most recently started timer
    let targetName = task_name;
    if (!targetName) {
      if (timers.size === 0) {
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(
                {
                  success: false,
                  message: "No running timers to stop.",
                },
                null,
                2
              ),
            },
          ],
        };
      }
      // Pick the last entry (most recently added)
      targetName = [...timers.keys()].pop();
    }

    // Look up the timer
    const timer = timers.get(targetName);
    if (!timer) {
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                success: false,
                message: `No running timer found for "${targetName}".`,
              },
              null,
              2
            ),
          },
        ],
      };
    }

    // Calculate elapsed time
    const elapsedMs = now.getTime() - timer.startTime.getTime();
    const elapsedSeconds = elapsedMs / 1000;
    const elapsedMinutes = +(elapsedSeconds / 60).toFixed(2);

    // Remove the timer and save to history
    timers.delete(targetName);
    history.push({
      task_name: targetName,
      start_time: timer.startTime.toISOString(),
      stop_time: now.toISOString(),
      elapsed_seconds: +elapsedSeconds.toFixed(2),
      elapsed_formatted: formatElapsed(elapsedSeconds),
      elapsed_minutes: elapsedMinutes,
      project: timer.project,
      tags: timer.tags,
      note: note || undefined,
    });

    // Build the response
    const result = {
      success: true,
      task_name: targetName,
      start_time: timer.startTime.toISOString(),
      stop_time: now.toISOString(),
      elapsed_seconds: +elapsedSeconds.toFixed(2),
      elapsed_formatted: formatElapsed(elapsedSeconds),
      elapsed_minutes: elapsedMinutes,
      message: `Timer stopped for "${targetName}" — elapsed ${formatElapsed(elapsedSeconds)}.`,
    };

    if (timer.project) result.project = timer.project;
    if (timer.tags) result.tags = timer.tags;
    if (note) result.note = note;

    return {
      content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
    };
  }
);

// =============================================================
// Tool 3: get_summary
// Shows all running timers, completed tasks, and totals.
// Can filter by project or tag.
// =============================================================
server.tool(
  "get_summary",
  "Get a summary of all tracked time — running timers, completed tasks, and totals. Can filter by project or tag.",
  {
    project: z
      .string()
      .optional()
      .describe("Filter summary to a specific project"),
    tag: z
      .string()
      .optional()
      .describe("Filter summary to tasks that have this tag"),
  },
  async ({ project, tag }) => {
    const now = new Date();

    // ---- Running timers ----
    let running = [...timers.entries()].map(([name, timer]) => {
      const elapsedSeconds = (now.getTime() - timer.startTime.getTime()) / 1000;
      return {
        task_name: name,
        start_time: timer.startTime.toISOString(),
        elapsed_so_far: formatElapsed(elapsedSeconds),
        elapsed_seconds: +elapsedSeconds.toFixed(2),
        project: timer.project,
        tags: timer.tags,
      };
    });

    // ---- Completed tasks (from history) ----
    let completed = [...history];

    // ---- Apply filters ----
    if (project) {
      running = running.filter((t) => t.project === project);
      completed = completed.filter((t) => t.project === project);
    }
    if (tag) {
      running = running.filter((t) => t.tags && t.tags.includes(tag));
      completed = completed.filter((t) => t.tags && t.tags.includes(tag));
    }

    // ---- Calculate totals from completed tasks ----
    const totalSeconds = completed.reduce((sum, t) => sum + t.elapsed_seconds, 0);

    // ---- Group totals by project ----
    const byProject = {};
    for (const task of completed) {
      const proj = task.project || "(no project)";
      byProject[proj] = (byProject[proj] || 0) + task.elapsed_seconds;
    }
    // Format each project total
    const projectTotals = Object.entries(byProject).map(([name, secs]) => ({
      project: name,
      total_seconds: +secs.toFixed(2),
      total_formatted: formatElapsed(secs),
    }));

    const result = {
      success: true,
      running_timers: running,
      running_count: running.length,
      completed_tasks: completed,
      completed_count: completed.length,
      total_elapsed_seconds: +totalSeconds.toFixed(2),
      total_elapsed_formatted: formatElapsed(totalSeconds),
      by_project: projectTotals,
      message:
        running.length === 0 && completed.length === 0
          ? "No timers recorded yet. Use start_timer to begin tracking."
          : `${running.length} running, ${completed.length} completed — total tracked: ${formatElapsed(totalSeconds)}.`,
    };

    return {
      content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
    };
  }
);

// =============================================================
// Start the server using stdio transport
// Claude Code communicates with MCP servers over stdin/stdout.
// =============================================================
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  // Server is now running — Claude Code can call our tools!
  console.error("Project Timer MCP server is running.");
}

main().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});
