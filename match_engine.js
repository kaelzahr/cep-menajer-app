export function buildMatchTimeline(data) {
  const raw = [...(data?.events || [])].sort((a, b) => (a.minute || 0) - (b.minute || 0));
  const homeName = data?.home?.name || "Ev Sahibi";
  const awayName = data?.away?.name || "Deplasman";
  const possHome = Number(data?.stats?.possession_home ?? 50);

  const goals = raw.filter(e => e.type === "GOAL").length;
  const cards = raw.filter(e => /CARD|YELLOW|RED/i.test(e.type || "")).length;
  const htAdd = Math.min(4, Math.max(1, 1 + (cards >= 2 ? 1 : 0) + (goals >= 2 ? 1 : 0)));
  const ftAdd = Math.min(6, Math.max(2, 2 + Math.floor(cards / 2) + (goals >= 3 ? 1 : 0)));

  const htStopMin = 45 + htAdd;
  const ftStopMin = 90 + ftAdd;

  const byMin = {};
  for (const ev of raw) {
    let min = Math.max(1, Math.min(90, Number(ev.minute || 1)));
    if (min > 45 && min < 50) min += htAdd;
    (byMin[min] ||= []).push(ev);
  }

  const timeline = [];
  for (let m = 1; m <= ftStopMin; m++) {
    const label =
      m <= 45 ? `${m}'` :
      m <= htStopMin ? `45+${m - 45}'` :
      m <= 90 ? `${m}'` :
      `90+${m - 90}'`;

    if (m === 1) {
      timeline.push({ m, label, type: "HT", text: `Hakem ilk düdüğü çaldı! ${homeName} - ${awayName} başlıyor.` });
    }

    if (byMin[m]) {
      for (const ev of byMin[m]) {
        const type = ev.type === "GOAL" ? "GOAL" : (/CARD|YELLOW|RED/i.test(ev.type || "") ? "CARD" : "SUB");
        timeline.push({
          m,
          label,
          type,
          text: ev.text || "Kritik pozisyon",
          hs: ev.home_score,
          as: ev.away_score,
          side: ev.side || "home",
          xg: type === "GOAL" ? 0.36 : 0.09,
          shot: type === "GOAL" ? 1 : 0,
          on: type === "GOAL" ? 1 : 0,
        });
      }
    } else if (m % 5 === 0 && m !== 45 && m !== 90) {
      const isHome = ((m * 11 + possHome) % 100) < possHome;
      timeline.push({
        m,
        label,
        type: "SUB",
        text: isHome
          ? `${homeName} pas trafiğini hızlandırdı, ceza sahası çevresinde boşluk arıyor.`
          : `${awayName} savunma bloğunu daralttı, hızlı geçiş kolluyor.`,
        side: isHome ? "home" : "away",
        xg: 0.03,
        shot: 0,
        on: 0,
      });
    }

    if (m === htStopMin) {
      timeline.push({ m, label: `İY +${htAdd}'`, type: "HT", text: `İlk yarı bitti. Hakem +${htAdd} dakika uzatma oynattı.` });
    }
    if (m === ftStopMin) {
      timeline.push({ m, label: `MS +${ftAdd}'`, type: "FT", text: `Son düdük! Karşılaşma +${ftAdd} dakika uzatmayla tamamlandı.` });
    }
  }

  return { timeline, htAdd, ftAdd, htStopMin, ftStopMin };
}
