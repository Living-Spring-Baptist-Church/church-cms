// The public site's logger: one JSON line per warning on stderr. Never log personal data.
export function logWarning(message: string, detail: string): void {
  process.stderr.write(`${JSON.stringify({ level: "warn", message, detail })}\n`);
}
