const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

// Shown instead of a blank window when the app's own page cannot load.
export function errorPageUrl(description: string): string {
  const html = `<!doctype html><meta charset="utf-8"><title>StreamHub</title>
<body style="font-family:sans-serif;background:#0b0b10;color:#eee;padding:40px">
<h1>StreamHub could not load its window</h1>
<p>${escapeHtml(description)}</p>
<p>Close StreamHub from the tray icon and open it again. If this keeps happening, reinstall the latest release and send the file streamhub.log from the StreamHub data folder.</p>
</body>`;
  return `data:text/html;charset=utf-8,${encodeURIComponent(html)}`;
}

export const isErrorPage = (url: string) => url.startsWith("data:text/html");
