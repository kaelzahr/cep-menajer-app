export function playerGen(p) {
  if (p && p.gen != null) return Math.round(Number(p.gen));
  const pos = String(p?.position || "OS").toUpperCase();
  const h = Number(p?.huc || 50);
  const s = Number(p?.sav || 50);
  const d = Number(p?.day || 50);
  const f = Number(p?.frm || 50);
  if (pos === "KL") return Math.round(s * 0.55 + d * 0.25 + f * 0.15 + h * 0.05);
  if (pos === "DF") return Math.round(s * 0.50 + d * 0.25 + f * 0.15 + h * 0.10);
  if (pos === "FV") return Math.round(h * 0.55 + d * 0.20 + f * 0.20 + s * 0.05);
  return Math.round(h * 0.30 + s * 0.25 + d * 0.25 + f * 0.20);
}

export function effectiveMatchRating(p) {
  const base = playerGen(p);
  const energy = Math.max(0, Math.min(100, Number(p?.energy ?? 100)));
  const fatiguePenalty = energy < 45 ? -6 : energy < 65 ? -3 : 0;
  const moraleBonus = Number(p?.morale ?? 70) >= 80 ? 2 : 0;
  return Math.max(35, base + fatiguePenalty + moraleBonus);
}

export function evaluateSquadHealth(players = [], tactic = {}) {
  const list = Array.isArray(players) ? players : [];
  const xiIds = new Set(tactic?.lineup_player_ids || []);
  const xi = list.filter((p) => xiIds.has(p.id));
  const active = xi.length >= 7 ? xi : list.slice(0, 11);

  const avgEnergy = active.length
    ? Math.round(active.reduce((a, p) => a + Number(p?.energy ?? 100), 0) / active.length)
    : 100;

  const lowEnergyCount = active.filter((p) => Number(p?.energy ?? 100) < 55).length;
  const avgEffectiveGen = active.length
    ? (active.reduce((a, p) => a + effectiveMatchRating(p), 0) / active.length).toFixed(1)
    : "0.0";

  let warning = null;
  if (lowEnergyCount >= 4) {
    warning = `${lowEnergyCount} as oyuncu yorgun: rotasyon veya düşük pres önerilir.`;
  } else if (avgEnergy < 65) {
    warning = `Takım kondisyonu %${avgEnergy}: ikinci yarıda taze yedekler hazır olsun.`;
  }

  return { avgEnergy, lowEnergyCount, avgEffectiveGen, warning };
}

export function suggestBestLineupIds(players = [], formation = "4-4-2") {
  const quotas = {
    "4-3-3": { KL: 1, DF: 4, OS: 3, FV: 3 },
    "3-5-2": { KL: 1, DF: 3, OS: 5, FV: 2 },
    "5-3-2": { KL: 1, DF: 5, OS: 3, FV: 2 },
    "4-4-2": { KL: 1, DF: 4, OS: 4, FV: 2 },
  }[formation] || { KL: 1, DF: 4, OS: 4, FV: 2 };

  const ranked = [...players].sort((a, b) => effectiveMatchRating(b) - effectiveMatchRating(a));
  const lineup = [];
  const used = new Set();

  for (const [pos, need] of Object.entries(quotas)) {
    const picks = ranked.filter((p) => !used.has(p.id) && String(p.position).toUpperCase() === pos).slice(0, need);
    for (const p of picks) {
      lineup.push(p.id);
      used.add(p.id);
    }
  }

  for (const p of ranked) {
    if (lineup.length >= 11) break;
    if (!used.has(p.id)) {
      lineup.push(p.id);
      used.add(p.id);
    }
  }

  const bench = ranked.filter((p) => !used.has(p.id)).slice(0, 7).map((p) => p.id);
  return { lineup_player_ids: lineup, bench_player_ids: bench };
}
