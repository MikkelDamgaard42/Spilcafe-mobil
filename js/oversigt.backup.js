document.addEventListener("DOMContentLoaded", init);

const JSON_URL =
  "https://raw.githubusercontent.com/cederdorff/race/refs/heads/master/data/games.json";

const FAV_KEY = "spilcafe_favorites";

const ICONS = {
  players: "assets/images/ikon-spillere.png",
  time: "assets/images/ur.png",
  shelf: "assets/images/placering.png",
};

// =======================
// FAVORITTER (STABIL)
// =======================
const Favs = {
  get() {
    return JSON.parse(localStorage.getItem(FAV_KEY) || "[]").map(String);
  },
  set(list) {
    localStorage.setItem(FAV_KEY, JSON.stringify(list));
  },
  has(id) {
    return this.get().includes(String(id));
  },
  toggle(id) {
    let list = this.get();
    const s = String(id);

    if (list.includes(s)) {
      list = list.filter((x) => x !== s);
      this.set(list);
      return false;
    } else {
      list.push(s);
      this.set(list);
      return true;
    }
  },
};

// =======================
// GLOBAL STATE FOR FILTERS
// =======================
const activeFilters = {
  varighed: null,
  antal: null,
  genre: null,
  svaerhedsgrad: null,
};

let allGames = [];

// =======================
// INIT
// =======================
function init() {
  const grid = document.querySelector(".game-grid");
  if (!grid) {
    console.error("FEJL: .game-grid mangler i HTML");
    return;
  }

  // BACK-KNAP
  const backBtn = document.getElementById("btnBack");
  if (backBtn) {
    backBtn.addEventListener("click", (e) => {
      e.preventDefault();
      if (window.history.length > 1) history.back();
      else location.href = "index.html";
    });
  }

  setupFilters();
  loadGames(grid);
}

// =======================
// HENT SPIL
// =======================
async function loadGames(grid) {
  try {
    grid.innerHTML = "<p>Indlæser spil…</p>";

    const res = await fetch(JSON_URL, { cache: "no-store" });
    const data = await res.json();
    const all = Array.isArray(data) ? data : data.games || [];

    // ✅ KUN VESTERGADE
    allGames = all.filter((g) =>
      (g.location || "").toLowerCase().includes("vestergade")
    );

    render(grid);

    // FAVORIT-KLIK
    grid.addEventListener("click", (e) => {
      const btn = e.target.closest(".heart-btn");
      if (!btn) return;
      e.preventDefault();
      e.stopPropagation();

      const id = btn.dataset.id;
      Favs.toggle(id);
      const isFav = Favs.has(id);

      btn.classList.toggle("is-fav", isFav);
      btn.setAttribute("aria-pressed", String(isFav));
    });
  } catch (err) {
    console.error("FEJL:", err);
    grid.innerHTML = "<p>Kunne ikke hente spil.</p>";
  }
}

// =======================
// RENDER MED MULTIFILTER
// =======================
function render(grid) {
  const filtered = allGames.filter((g) => {
    return (
      matchFilter(g, "varighed") &&
      matchFilter(g, "antal") &&
      matchFilter(g, "genre") &&
      matchFilter(g, "svaerhedsgrad")
    );
  });

  if (!filtered.length) {
    grid.innerHTML = "<p>Ingen spil matcher dine filtre.</p>";
    return;
  }

  grid.innerHTML = filtered.map(renderCard).join("");
}

function matchFilter(game, key) {
  const val = activeFilters[key];
  if (!val || val === "alle") return true;

  if (key === "genre") {
    return (game.genre || "").toLowerCase() === val;
  }

  if (key === "svaerhedsgrad") {
    return (game.difficulty || "").toLowerCase() === val;
  }

  if (key === "antal") {
    const p = game.players;
    if (!p) return false;
    
    // Get min and max from game data
    let min, max;
    if (typeof p === "object" && p.min != null) {
      min = p.min;
      max = p.max;
    } else if (typeof p === "string") {
      // Parse strings like "2-4" or "8+"
      if (p.includes("+")) {
        min = parseInt(p);
        max = 999; // infinite
      } else if (p.includes("-") || p.includes("–")) {
        const parts = p.split(/[-–]/);
        min = parseInt(parts[0]);
        max = parseInt(parts[1]);
      } else {
        min = max = parseInt(p);
      }
    } else {
      min = max = p;
    }
    
    // Check overlap with filter range
    if (val === "2-4") {
      return max >= 2 && min <= 4;
    } else if (val === "4-8") {
      return max >= 4 && min <= 8;
    } else if (val === "8+") {
      return max >= 8;
    }
    return false;
  }

  if (key === "varighed") {
    return mapPlaytime(game.playtime) === val;
  }

  return true;
}

// =======================
// FILTER-SETUP
// =======================
function setupFilters() {
  // Toggle filter panel visibility
  document.querySelectorAll(".filter-btn").forEach((btn) => {
    const key = btn.dataset.filter;
    btn.addEventListener("click", () => {
      const panel = document.getElementById(`${key}-options`);
      if (!panel) return;

      const isVisible = panel.style.display === "flex";
      
      // Close all panels first
      document
        .querySelectorAll(".filter-options")
        .forEach((o) => (o.style.display = "none"));

      // Toggle current panel
      if (!isVisible) {
        panel.style.display = "flex";
      }
    });
  });

  // Handle option selection
  document.querySelectorAll(".option-btn").forEach((btn) => {
    const dataKey = Array.from(btn.attributes).find((a) =>
      a.name.startsWith("data-")
    );

    if (!dataKey) return;

    const key = dataKey.name.replace("data-", "");
    const value = dataKey.value.toLowerCase();

    btn.addEventListener("click", () => {
      // Toggle filter: if already active with same value, clear it
      if (activeFilters[key] === value && value !== "alle") {
        activeFilters[key] = null;
        btn.classList.remove("active");
      } else {
        activeFilters[key] = value === "alle" ? null : value;
        
        // Remove active from siblings, add to this button
        const parent = btn.parentElement;
        parent.querySelectorAll(".option-btn").forEach(b => b.classList.remove("active"));
        if (value !== "alle") {
          btn.classList.add("active");
        }
      }

      // Keep panel open so user can see their selection
      // Panel only closes when clicking outside or another filter button

      const grid = document.querySelector(".game-grid");
      render(grid);
    });
  });

  // Close panels when clicking outside
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".filter-bar") && !e.target.closest(".filter-options")) {
      document.querySelectorAll(".filter-options").forEach((o) => {
        o.style.display = "none";
      });
    }
  });
}

// =======================
// CARD-HTML
// =======================
function renderCard(g) {
  const id = String(g.id);
  const isFav = Favs.has(id);

  return `
  <article class="game-card" data-id="${id}">
    <button class="heart-btn ${isFav ? "is-fav" : ""}" data-id="${id}" aria-pressed="${isFav}" aria-label="Favorit">
      <svg width="22" height="22" viewBox="0 0 24 24">
        <path d="M12 21s-6.5-4-8.5-7.5C1.6 10 3.2 6 7 6c2.1 0 3.3 1.2 5 3 1.7-1.8 2.9-3 5-3 3.8 0 5.4 4 3.5 7.5S12 21 12 21z"/>
      </svg>
    </button>

    <a href="detail.html?id=${id}" aria-label="Se detaljer om ${g.title}">
      <img class="game-img" src="${g.image}" alt="${g.title}">
    </a>

    <h3 class="game-title">
      <a href="detail.html?id=${id}">${g.title}</a>
    </h3>

    <div class="meta">
      <div class="meta-item" title="Spillere">
        <img src="${ICONS.players}" alt="">
        <small>${playersText(g.players)}</small>
      </div>
      <div class="meta-item" title="Spilletid">
        <img src="${ICONS.time}" alt="">
        <small>${playtimeText(g.playtime)}</small>
      </div>
      <div class="meta-item" title="Hylde">
        <img src="${ICONS.shelf}" alt="">
        <small>${g.shelf || ""}</small>
      </div>
    </div>
  </article>
  `;
}

// =======================
// TEKSTHJÆLPERE
// =======================
function playersText(p) {
  if (!p) return "";
  if (typeof p === "object" && p.min != null)
    return `${p.min}–${p.max}`;
  return p;
}

function playtimeText(mins) {
  if (!mins) return "";
  const h = Math.floor(mins / 60);
  return h >= 1 ? `${h}t` : `${mins}m`;
}

function mapPlaytime(mins) {
  if (!mins) return "";
  if (mins <= 60) return "0-1 time";
  if (mins <= 120) return "1-2 timer";
  return "2-3 timer";
}
