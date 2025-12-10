// =======================
// KONSTANTER
// =======================
const JSON_URL = "https://raw.githubusercontent.com/cederdorff/race/refs/heads/master/data/games.json";
const FAV_KEY = "spilcafe_favorites";

// Stier til ikoner
const ICONS = {
  players: "assets/images/ikon-spillere.png",
  time: "assets/images/ur.png",
  shelf: "assets/images/placering.png",
};

// ===== Favoritfunktion (localStorage) =====
const Favs = {
  get: () => JSON.parse(localStorage.getItem(FAV_KEY) || "[]"),
  has: (id) => Favs.get().includes(String(id)),
  toggle: (id) => {
    const list = Favs.get();
    const str = String(id);
    const newList = list.includes(str) ? list.filter(x => x !== str) : [...list, str];
    localStorage.setItem(FAV_KEY, JSON.stringify(newList));
  }
};

// =======================
// FILTER STATE
// =======================
// Multi-select: genre og svaerhedsgrad kan have flere værdier
const activeFilters = { 
  varighed: null,       // enkelt værdi
  antal: null,          // enkelt værdi
  genre: [],            // array for multi-select
  svaerhedsgrad: []     // array for multi-select
};

let allGames = [];
let gridElement;

// =======================
// INIT
// =======================
function init() {
  gridElement = document.querySelector(".game-grid");
  
  // Tilbage-knap
  const backBtn = document.getElementById("btnBack");
  if (backBtn) backBtn.onclick = () => window.history.length > 1 ? history.back() : location.href = "index.html";
  
  setupFilters();
  loadGames(gridElement);
}

document.addEventListener("DOMContentLoaded", init);

// ===== Hent data fra JSON =====
async function loadGames(grid) {
  try {
    grid.innerHTML = "<p>Indlæser spil…</p>";
    
    const res = await fetch(JSON_URL, { cache: "no-store" });
    const data = await res.json();
    
    // Kun spil fra Vestergade
    allGames = (Array.isArray(data) ? data : data.games || [])
      .filter(g => (g.location || "").toLowerCase().includes("vestergade"));
    
    render(grid);
    
    // Favorit-klik handler
    grid.onclick = (e) => {
      const btn = e.target.closest(".heart-btn");
      if (btn) {
        Favs.toggle(btn.dataset.id);
        btn.classList.toggle("is-fav", Favs.has(btn.dataset.id));
      }
    };
  } catch (err) {
    grid.innerHTML = "<p>Kunne ikke hente spil.</p>";
  }
}

// ===== Filtrering =====
function render(grid) {
  const filtered = allGames.filter(g => {
    // Genre filter (multi-select)
    if (activeFilters.genre.length > 0) {
      if (!activeFilters.genre.includes((g.genre || "").toLowerCase())) return false;
    }
    
    // Sværhedsgrad filter (multi-select)
    if (activeFilters.svaerhedsgrad.length > 0) {
      if (!activeFilters.svaerhedsgrad.includes((g.difficulty || "").toLowerCase())) return false;
    }
    
    // Varighed filter (enkelt valg)
    if (activeFilters.varighed) {
      const m = g.playtime || 0;
      const cat = m <= 60 ? "0-1 time" : m <= 120 ? "1-2 timer" : "2-3 timer";
      if (cat !== activeFilters.varighed) return false;
    }
    
    // Antal spillere filter (enkelt valg med overlap)
    if (activeFilters.antal) {
      const min = g.players?.min ?? 4;
      const max = g.players?.max ?? 4;
      const ranges = {
        "2-4": max >= 2 && min <= 4,
        "4-8": max >= 4 && min <= 8,
        "8+": max >= 8
      };
      if (!ranges[activeFilters.antal]) return false;
    }
    
    return true;
  });
  
  grid.innerHTML = filtered.length ? filtered.map(renderCard).join("") : "<p>Ingen spil matcher dine filtre.</p>";
}

// ===== Multifiltrering =====
function setupFilters() {
  // Åbn/luk filter-paneler
  document.querySelectorAll(".filter-btn").forEach(btn => {
    btn.onclick = () => {
      const panel = document.getElementById(`${btn.dataset.filter}-options`);
      if (!panel) return;
      const isOpen = panel.style.display === "flex";
      
      // Luk alle paneler
      document.querySelectorAll(".filter-options").forEach(p => p.style.display = "none");
      
      // Åbn dette panel hvis det var lukket
      if (!isOpen) panel.style.display = "flex";
    };
  });
  
  // Håndter filter-valg
  document.querySelectorAll(".option-btn").forEach(btn => {
    btn.onclick = () => {
      const attr = Array.from(btn.attributes).find(a => a.name.startsWith("data-"));
      if (!attr) return;
      
      const key = attr.name.replace("data-", "");
      const val = attr.value.toLowerCase();
      
      // Multi-select for genre og sværhedsgrad
      if (key === "genre" || key === "svaerhedsgrad") {
        if (val === "alle") {
          // Nulstil filteret
          activeFilters[key] = [];
          btn.parentElement.querySelectorAll(".option-btn").forEach(b => b.classList.remove("active"));
        } else {
          // Toggle værdien i array
          if (activeFilters[key].includes(val)) {
            activeFilters[key] = activeFilters[key].filter(v => v !== val);
            btn.classList.remove("active");
          } else {
            activeFilters[key].push(val);
            btn.classList.add("active");
          }
        }
      } 
      // Enkelt-select for varighed og antal
      else {
        if (activeFilters[key] === val && val !== "alle") {
          activeFilters[key] = null;
          btn.classList.remove("active");
        } else {
          activeFilters[key] = val === "alle" ? null : val;
          btn.parentElement.querySelectorAll(".option-btn").forEach(b => b.classList.remove("active"));
          if (val !== "alle") btn.classList.add("active");
        }
      }
      
      render(gridElement);
    };
  });
  
  // Luk paneler ved klik udenfor
  document.onclick = (e) => {
    if (!e.target.closest(".filter-bar") && !e.target.closest(".filter-options")) {
      document.querySelectorAll(".filter-options").forEach(p => p.style.display = "none");
    }
  };
}

// =======================
// RENDER SPILKORT
// =======================
function renderCard(g) {
  const id = String(g.id);
  
  // Format spillere (f.eks. "2–6")
  const players = g.players?.min ? `${g.players.min}–${g.players.max}` : g.players || "";
  
  // Format spilletid (f.eks. "2t" eller "45m")
  const hours = Math.floor((g.playtime || 0) / 60);
  const playtime = g.playtime ? (hours >= 1 ? `${hours}t` : `${g.playtime}m`) : "";
  
  return `
  <article class="game-card" data-id="${id}">
    <button class="heart-btn ${Favs.has(id) ? "is-fav" : ""}" data-id="${id}">
      <svg width="22" height="22" viewBox="0 0 24 24">
        <path d="M12 21s-6.5-4-8.5-7.5C1.6 10 3.2 6 7 6c2.1 0 3.3 1.2 5 3 1.7-1.8 2.9-3 5-3 3.8 0 5.4 4 3.5 7.5S12 21 12 21z"/>
      </svg>
    </button>
    <a href="detail.html?id=${id}"><img class="game-img" src="${g.image}" alt="${g.title}"></a>
    <h3 class="game-title"><a href="detail.html?id=${id}">${g.title}</a></h3>
    <div class="meta">
      <div class="meta-item"><img src="${ICONS.players}" alt=""><small>${players}</small></div>
      <div class="meta-item"><img src="${ICONS.time}" alt=""><small>${playtime}</small></div>
      <div class="meta-item"><img src="${ICONS.shelf}" alt=""><small>${g.shelf || ""}</small></div>
    </div>
  </article>`;
}
