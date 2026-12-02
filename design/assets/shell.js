// Injects the shared shell (sidebar, topbar, command palette) so each mockup only contains its page.
(function () {
  const icons = {
    tonight: '<path d="M12 3v3M12 18v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M3 12h3M18 12h3"/><circle cx="12" cy="12" r="3.2"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17"/>',
    composer: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/>',
    accounts: '<circle cx="9" cy="8" r="3.5"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M17 11a3 3 0 1 0 0-6M21 20c0-2.6-1.6-4.8-4-5.6"/>',
    activity: '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
  };
  const nav = [
    ["tonight", "Tonight", "tonight.html", "G T"],
    ["calendar", "Calendar", "calendar.html", "G C"],
    ["composer", "Template", "composer.html", "G E"],
    ["accounts", "Accounts", "accounts.html", "G A"],
    ["activity", "Activity", "activity.html", "G L"],
  ];
  const page = document.body.dataset.page;
  const icon = document.createElement("link");
  icon.rel = "icon";
  icon.href = "data:,";
  document.head.append(icon);
  const title = document.body.dataset.title || "";
  const body = document.createElement("div");
  body.className = "content";
  while (document.body.firstChild) body.appendChild(document.body.firstChild);
  const side = document.createElement("aside");
  side.className = "sidebar";
  side.innerHTML = `
    <div class="brand"><div class="logo">S</div><span class="t">StreamHub</span></div>
    <nav class="nav">${nav
      .map(([id, label, href, k]) => `<a href="${href}" class="${id === page ? "on" : ""}"><svg viewBox="0 0 24 24">${icons[id]}</svg><span class="t">${label}</span><span class="k">${k}</span></a>`)
      .join("")}</nav>
    <div class="side-foot">
      <div class="obs-pill"><span class="dot" style="color:var(--ok)"></span><span class="t">OBS ready · 5 keys loaded</span></div>
      <div class="obs-pill"><span class="dot" style="color:var(--faint)"></span><span class="t">Tokens on this device only</span></div>
    </div>`;
  const top = document.createElement("header");
  top.className = "topbar";
  top.innerHTML = `<div class="crumb">StreamHub / <b>${title}</b></div>
    <div class="search" id="open-palette"><span>Search or run a command…</span><kbd>Ctrl K</kbd></div>`;
  body.prepend(top);
  document.body.append(side, body);

  const overlay = document.createElement("div");
  overlay.className = "overlay";
  overlay.innerHTML = `<div class="palette"><input placeholder="Type a command…" autofocus>
    <div class="grp"><div class="eyebrow" style="padding:6px 10px">Suggested</div>
      <div class="item sel">Schedule tonight everywhere<kbd style="margin-left:auto">↵</kbd></div>
      <div class="item">Skip tomorrow</div><div class="item">Change tomorrow's title on all platforms</div>
      <div class="item">Copy YouTube key</div><div class="item">Reconnect Kick</div><div class="item">Open X to schedule manually</div><div class="item">Open Rumble to schedule manually</div></div></div>`;
  document.body.append(overlay);
  const toast = document.createElement("div");
  toast.className = "toast";
  document.body.append(toast);

  const open = (v) => {
    overlay.classList.toggle("open", v);
    if (v) overlay.querySelector("input").focus();
  };
  document.getElementById("open-palette").onclick = () => open(true);
  overlay.onclick = (e) => e.target === overlay && open(false);
  addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") (e.preventDefault(), open(true));
    if (e.key === "Escape") open(false);
  });
  window.say = (msg) => {
    toast.textContent = msg;
    toast.classList.add("show");
    setTimeout(() => toast.classList.remove("show"), 1800);
  };
  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-toast]");
    if (t) say(t.dataset.toast);
  });
})();
