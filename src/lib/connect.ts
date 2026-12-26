// How to add Twiggy to each app. Used by the docs, their text version and the Profile page, so all three always show the same setup.
export const KEY_PLACEHOLDER = 'YOUR_KEY';
export interface Setup { id: string; app: string; where: string; lang: 'bash' | 'json'; code: string }

export function setups(mcpUrl: string, key = KEY_PLACEHOLDER): Setup[] {
  const headers = { Authorization: `Bearer ${key}` };
  const config = (value: object) => JSON.stringify(value, null, 2);
  return [
    { id: 'claude-code', app: 'Claude Code', where: 'Run this in your terminal.', lang: 'bash', code: `claude mcp add --transport http twiggy ${mcpUrl} \\\n  --header "Authorization: Bearer ${key}"` },
    // The key goes through env because Claude Desktop on Windows breaks arguments that contain a space.
    { id: 'claude-desktop', app: 'Claude Desktop', where: 'Add this to `claude_desktop_config.json` (Settings, Developer, Edit config), then restart the app. It needs Node.js.', lang: 'json', code: config({ mcpServers: { twiggy: { command: 'npx', args: ['-y', 'mcp-remote', mcpUrl, '--header', 'Authorization:${TWIGGY_AUTH}'], env: { TWIGGY_AUTH: headers.Authorization } } } }) },
    { id: 'cursor', app: 'Cursor', where: 'Add this to `~/.cursor/mcp.json`. For one project only, use `.cursor/mcp.json` in that project and keep the file out of git.', lang: 'json', code: config({ mcpServers: { twiggy: { url: mcpUrl, headers } } }) },
    { id: 'vs-code', app: 'VS Code', where: 'Run "MCP: Open User Configuration" from the Command Palette and add this. For one project only, use `.vscode/mcp.json` and keep the file out of git.', lang: 'json', code: config({ servers: { twiggy: { type: 'http', url: mcpUrl, headers } } }) },
  ];
}
