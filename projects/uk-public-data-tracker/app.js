(function () {
  // Absolute path from site root so the dashboard works when served at
  // /projects/uk-public-data-tracker/ on Cloudflare Pages.
  const DATA_URL = "/data/uk-public-datasets.json";
  const tbody = document.getElementById("tbody");
  const updatedEl = document.getElementById("updated");
  const countEl = document.getElementById("count");
  const emptyEl = document.getElementById("empty");
  const categoryFilter = document.getElementById("category-filter");
  const searchInput = document.getElementById("search");
  const btnExportJson = document.getElementById("btn-export-json");
  const btnExportCsv = document.getElementById("btn-export-csv");
  const btnNotify = document.getElementById("btn-notify");

  let datasets = [];

  // Escape text for safe attribute insertion (defence in depth; data is already sanitised on publish).
  function escAttr(s) {
    return String(s == null ? "" : s).replace(/"/g, "&quot;");
  }
  function escText(s) {
    return String(s == null ? "" : s);
  }

  function categoryBadge(cat) {
    const c = (cat || "other").toLowerCase();
    return `<span class="category">${escText(c)}</span>`;
  }

  function statusBadge(status) {
    const s = (status || "unchanged").toLowerCase();
    return `<span class="status ${s}">${escText(s)}</span>`;
  }

  function render(list) {
    tbody.innerHTML = "";
    if (!list || list.length === 0) {
      emptyEl.classList.remove("hidden");
      return;
    }
    emptyEl.classList.add("hidden");
    countEl.textContent = list.length + " datasets";
    tbody.innerHTML = list.map(d => {
      const title = escText(d.title || d.name || "Untitled");
      const url = d.url ? `https://${d.url.replace(/^https?:\/\//i, "")}` : null;
      const desc = escText(d.description || "—");
      const link = url
        ? `<a class="url-link" href="${escAttr(url)}" target="_blank" rel="noopener">${title}</a>`
        : title;
      return `
        <tr>
          <td>${statusBadge(d.change_status)}</td>
          <td>${link}</td>
          <td class="desc">${desc}</td>
          <td>${categoryBadge(d.category)}</td>
          <td>${escText(d.organization || "—")}</td>
          <td class="desc">${d.num_resources}</td>
          <td>${escText(d.last_checked ? new Date(d.last_checked).toLocaleDateString() : "—")}</td>
        </tr>
      `;
    }).join("");
  }

  function filterAndRender() {
    const cat = categoryFilter.value;
    const q = (searchInput.value || "").toLowerCase();
    const list = datasets.filter(d => {
      if (cat && d.category !== cat) return false;
      if (q) {
        const hay = ((d.title || "") + " " + (d.description || "") + " " + (d.organization || "")).toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    render(list);
  }

  // Populate category dropdown from data.
  function buildCategories(list) {
    const cats = [...new Set(list.map(d => d.category).filter(Boolean))].sort();
    categoryFilter.innerHTML = '<option value="">All categories</option>' +
      cats.map(c => `<option value="${escAttr(c)}">${escText(c.charAt(0).toUpperCase() + c.slice(1))}</option>`).join("");
  }

  fetch(DATA_URL)
    .then(res => {
      if (!res.ok) throw new Error("No data available");
      return res.json();
    })
    .then(payload => {
      datasets = payload.datasets || [];
      updatedEl.textContent = "Last updated: " + new Date(payload.updated || Date.now()).toLocaleDateString();
      countEl.textContent = datasets.length + " datasets";
      buildCategories(datasets);
      render(datasets);
    })
    .catch(() => {
      emptyEl.classList.remove("hidden");
    });

  categoryFilter.addEventListener("change", filterAndRender);
  searchInput.addEventListener("input", filterAndRender);

  // ---- Export ----
  btnExportJson.addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(datasets, null, 2)], { type: "application/json" });
    download(blob, "uk-public-datasets.json");
  });

  btnExportCsv.addEventListener("click", () => {
    const headers = ["id", "title", "category", "description", "organization", "num_resources", "change_status", "last_checked", "url"];
    const rows = [headers.join(",")];
    for (const d of datasets) {
      const esc = (v) => {
        const s = String(v == null ? "" : v);
        if (/[",\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
        return s;
      };
      rows.push(headers.map(h => esc(d[h])).join(","));
    }
    const blob = new Blob([rows.join("\n")], { type: "text/csv" });
    download(blob, "uk-public-datasets.csv");
  });

  function download(blob, name) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  // ---- Optional change alerts via browser notifications ----
  btnNotify.addEventListener("click", async () => {
    if (!("Notification" in window)) {
      alert("Notifications not supported in this browser.");
      return;
    }
    if (Notification.permission === "granted") {
      btnNotify.classList.add("active");
      btnNotify.textContent = "Change alerts on";
      return;
    }
    if (Notification.permission === "denied") {
      alert("Notifications are blocked. Enable them in site settings to receive change alerts.");
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === "granted") {
      btnNotify.classList.add("active");
      btnNotify.textContent = "Change alerts on";
      new Notification("UK Public Data Tracker", {
        body: "Change alerts enabled. You'll be notified when newly published data contains changed datasets.",
        icon: "",
      });
    } else {
      alert("Notification permission not granted.");
    }
  });
})();
