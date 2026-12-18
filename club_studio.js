export function computeFormStrip(standings, clubId) {
  const row = (standings || []).find((r) => r.club_id === clubId || r.is_me);
  const raw = String(row?.form || row?.recent_form || "").toUpperCase();
  const letters = raw.replace(/[^WGDLMN]/g, "").slice(-5).split("");
  if (!letters.length) {
    const won = Number(row?.won || 0);
    const drawn = Number(row?.drawn || 0);
    const lost = Number(row?.lost || 0);
    const total = Math.min(5, won + drawn + lost);
    for (let i = 0; i < total; i++) {
      if (i < won) letters.push("G");
      else if (i < won + drawn) letters.push("B");
      else letters.push("M");
    }
  }
  return letters.map((ch) => {
    if (ch === "W" || ch === "G") return { code: "G", label: "G" };
    if (ch === "D" || ch === "B") return { code: "B", label: "B" };
    return { code: "M", label: "M" };
  });
}

export function buildMatchdayBrief(hub, league, club) {
  const opp = hub?.next_opponent || null;
  const lg = league?.league || hub?.league_summary || null;
  const standings = league?.standings || [];
  const form = computeFormStrip(standings, club?.id);

  const myRow = standings.find((r) => r.is_me) || null;
  const rank = myRow?.rank ?? lg?.rank ?? "-";
  const points = myRow?.points ?? lg?.points ?? 0;
  const promoGap = standings[1] && myRow ? Math.max(0, standings[1].points - myRow.points) : null;

  let tacticalAdvice = "Dengeli blok kur; orta sahada top kaybını azalt.";
  if (opp) {
    const oppGen = Number(opp.avg_gen || 55);
    const oppForm = String(opp.formation || "4-4-2");
    if (oppGen >= 60) {
      tacticalAdvice = "Rakip güçlü: Kontra + Orta pres ile savunma arkası boşluğu kolla.";
    } else if (oppForm.includes("5-")) {
      tacticalAdvice = "Beşli savunmaya karşı Hücum + Yüksek pres ile kanatları zorla.";
    } else if (opp.is_home) {
      tacticalAdvice = "İç saha avantajı: Erken gol için tempolu başla.";
    }
  }

  return {
    opp,
    rank,
    points,
    promoGap,
    form,
    tacticalAdvice,
    tierLabel: lg ? `${lg.tier} Lig · Grup ${lg.group_number}` : "Sezon 1",
  };
}

export function buildPostMatchReport(meta, stats, clubName) {
  const homeName = meta?.home?.name || "Ev Sahibi";
  const awayName = meta?.away?.name || "Deplasman";
  const gh = Number(stats?.goalsHome ?? meta?.home_goals ?? 0);
  const ga = Number(stats?.goalsAway ?? meta?.away_goals ?? 0);
  const isHome = homeName === clubName;

  let verdict = "Beraberlik — İkinci yarıdaki denge belirleyici oldu.";
  let tone = "draw";
  if ((isHome && gh > ga) || (!isHome && ga > gh)) {
    verdict = "Galibiyet — Plan tuttu, soyunma odasında moraller yüksek.";
    tone = "win";
  } else if ((isHome && gh < ga) || (!isHome && ga < gh)) {
    verdict = "Mağlubiyet — Kritik anlarda ceza sahası savunması aksadı.";
    tone = "loss";
  }

  const xgh = Number(stats?.xgHome || 0);
  const xga = Number(stats?.xgAway || 0);
  const xgLine = `xG: ${homeName} ${xgh.toFixed(2)} - ${xga.toFixed(2)} ${awayName}`;
  const mvp = meta?.mvp?.name ? `${meta.mvp.name} (${meta.mvp.rating})` : null;
  const kpGain = Number(meta?.reward_kp || 0) + Number(meta?.stadium_bonus_kp || 0);

  return { verdict, tone, xgLine, mvp, kpGain, score: `${gh} - ${ga}` };
}
