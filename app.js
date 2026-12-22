(() => {
  const MONTHS = [
    { name: "Janvier",   season: "hiver" },
    { name: "Février",   season: "hiver" },
    { name: "Mars",      season: "printemps" },
    { name: "Avril",     season: "printemps" },
    { name: "Mai",       season: "printemps" },
    { name: "Juin",      season: "été" },
    { name: "Juillet",   season: "été" },
    { name: "Août",      season: "été" },
    { name: "Septembre", season: "automne" },
    { name: "Octobre",   season: "automne" },
    { name: "Novembre",  season: "automne" },
    { name: "Décembre",  season: "hiver" },
  ];
  const DAY_MS = 86400000;

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };

  // One person per line: "JJ/MM[/AAAA]  Nom [(Surnom)] [-- JJ/MM/AAAA]".
  // Lines starting with # are comments.
  const LINE = /^(\d{1,2})\s*\/\s*(\d{1,2})(?:\s*\/\s*(\d{4}))?\s+(.+?)(?:\s+--\s*(\d{1,2})\s*\/\s*(\d{1,2})\s*\/\s*(\d{4}))?$/;
  function parse(text) {
    const people = [];
    text.split(/\r?\n/).forEach((raw, i) => {
      const line = raw.trim();
      if (!line || line.startsWith("#")) return;
      const m = line.match(LINE);
      if (!m) { console.warn(`anniversaires.txt ligne ${i + 1} ignorée :`, raw); return; }
      const day = +m[1], month = +m[2];
      if (month < 1 || month > 12 || day < 1 || day > 31) {
        console.warn(`anniversaires.txt ligne ${i + 1} : date invalide`, raw); return;
      }
      // A trailing "(Surnom)" is shown as a nickname under the name.
      const nm = m[4].trim().match(/^(.*?)\s*\(([^()]+)\)$/);
      people.push({
        day, month,
        name: nm ? nm[1] : m[4].trim(),
        nick: nm ? nm[2].trim() : null,
        born: m[3] ? +m[3] : null,
        died: m[7] ? +m[7] : null,
      });
    });
    return people.sort((a, b) => a.month - b.month || a.day - b.day || a.name.localeCompare(b.name, "fr"));
  }

  const ans = (n) => `${n} ${n > 1 ? "ans" : "an"}`;

  // Under each name: birth year and the age for the current year —
  // "aura 42 ans" until the birthday, then "42 ans".
  function ageLine(p, today) {
    if (!p.born) return null;
    if (p.died) return `${p.born} – ${p.died}`;
    const t = new Date(today);
    const year = t.getUTCFullYear();
    const age = year - p.born;
    const reached = p.month < t.getUTCMonth() + 1 ||
      (p.month === t.getUTCMonth() + 1 && p.day <= t.getUTCDate());
    // Under a year old: age in months.
    const months = (year - p.born) * 12 + (t.getUTCMonth() + 1 - p.month) - (t.getUTCDate() < p.day ? 1 : 0);
    if (months < 12) return `${p.born} · ${months < 1 ? "moins d'un mois" : `${months} mois`}`;
    return `${p.born} · ${reached ? "" : "aura "}${ans(age)}`;
  }
  // Age reached on a given birthday date (for the callout).
  const turning = (p, date) => p.born && !p.died ? date.getUTCFullYear() - p.born : null;

  // "?date=AAAA-MM-JJ" in the URL simulates another day (for testing).
  const todayUTC = () => {
    const q = new URLSearchParams(location.search).get("date");
    const m = q && q.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (m) return Date.UTC(+m[1], +m[2] - 1, +m[3]);
    const d = new Date();
    return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  };

  // Days until next occurrence (0 = today).
  function daysUntil(p, today) {
    const year = new Date(today).getUTCFullYear();
    const at = (y) => {
      // 29/02 on a non-leap year is celebrated on 28/02.
      const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
      const day = p.month === 2 && p.day === 29 && !leap ? 28 : p.day;
      return Date.UTC(y, p.month - 1, day);
    };
    let t = at(year);
    if (t < today) t = at(year + 1);
    return { days: Math.round((t - today) / DAY_MS), date: new Date(t) };
  }

  // Google Calendar "add event" link: all-day, repeats every year.
  const ymd = (d) => d.toISOString().slice(0, 10).replace(/-/g, "");
  function gcalUrl(p, date) {
    const end = new Date(date.getTime() + DAY_MS);
    const params = new URLSearchParams({
      action: "TEMPLATE",
      text: `🎂 Anniversaire de ${p.name}`,
      dates: `${ymd(date)}/${ymd(end)}`,
      recur: "RRULE:FREQ=YEARLY",
      details: `Calendrier des anniversaires de la famille : ${location.origin}${location.pathname}`,
    });
    return `https://calendar.google.com/calendar/render?${params}`;
  }
  const CAL_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4M12 13v5M9.5 15.5h5"/></svg>';
  function gcalLink(p, date, cls, label) {
    const a = el("a", cls);
    a.href = gcalUrl(p, date);
    a.target = "_blank";
    a.rel = "noopener";
    a.title = `Ajouter l'anniversaire de ${p.name} à Google Agenda`;
    if (label != null) {
      a.innerHTML = CAL_ICON;
      a.append(el("span", null, label));
    }
    return a;
  }

  const fmtLong = (d) => d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const fmtShort = (d) => d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const joinNames = (names) => names.length < 2 ? names[0] : names.slice(0, -1).join(", ") + " et " + names.at(-1);

  function renderNext(people, today) {
    const box = document.getElementById("next");
    box.replaceChildren();
    if (!people.length) { box.append(el("p", "next-loading", "Aucun anniversaire pour l'instant.")); return; }

    const upcoming = people
      .filter((p) => !p.died)
      .map((p) => ({ ...p, ...daysUntil(p, today) }))
      .sort((a, b) => a.days - b.days);

    // Group by day count.
    const groups = [];
    for (const u of upcoming) {
      const g = groups.at(-1);
      if (g && g.days === u.days) g.people.push(u);
      else groups.push({ days: u.days, date: u.date, people: [u] });
    }
    const [first, ...rest] = groups;
    const names = joinNames(first.people.map((p) => p.name));

    const counter = el("div", "next-counter");
    const lead = el("div", "next-lead");
    const who = el("div", "next-who");

    if (first.days === 0) {
      box.classList.add("is-today");
      counter.append(el("span", "next-num", "🎉"));
      lead.append(el("p", "next-kicker", "C'est aujourd'hui !"));
      who.append(el("p", "next-name", `Joyeux anniversaire ${names}`));
      who.append(el("p", "next-date", fmtLong(first.date)));
    } else {
      counter.append(el("span", "next-num", String(first.days)));
      counter.append(el("span", "next-unit", first.days === 1 ? "jour" : "jours"));
      lead.append(el("p", "next-kicker", first.days === 1 ? "Prochain anniversaire · demain" : "Prochain anniversaire"));
      who.append(el("p", "next-name", names));
      const ages = first.people.map((p) => turning(p, first.date)).filter((a) => a);
      const agePart = first.people.length === 1 && ages.length ? ` · aura ${ans(ages[0])}` : "";
      who.append(el("p", "next-date", fmtLong(first.date) + agePart));
    }
    const adds = el("p", "next-adds");
    first.people.forEach((p) => adds.append(gcalLink(p, first.date, "gcal-chip",
      first.people.length > 1 ? `Ajouter ${p.name}` : "Ajouter à Google Agenda")));
    who.append(adds);

    const text = el("div", "next-text");
    text.append(lead, who);

    if (rest.length) {
      const after = el("p", "next-after");
      after.append(el("span", "next-after-label", "Ensuite"));
      rest.slice(0, 2).forEach((g) => {
        const item = el("span", "next-after-item");
        item.append(el("strong", null, joinNames(g.people.map((p) => p.name))));
        const a = g.people.length === 1 ? turning(g.people[0], g.date) : null;
        item.append(document.createTextNode(` · ${fmtShort(g.date)}${a ? ` · aura ${ans(a)}` : ""} (J-${g.days})`));
        after.append(item);
      });
      text.append(after);
    }

    box.append(counter, text);
    return first;
  }

  function renderCalendar(people, today, next) {
    const cal = document.getElementById("calendar");
    cal.replaceChildren();
    const t = new Date(today);
    const curMonth = t.getUTCMonth() + 1, curDay = t.getUTCDate();
    const nextKeys = new Set(next ? next.people.map((p) => `${p.month}-${p.day}-${p.name}`) : []);

    MONTHS.forEach((m, i) => {
      const month = i + 1;
      const card = el("article", `month m${month}`);
      if (month === curMonth) card.classList.add("is-current");

      const head = el("header", "month-head");
      head.append(el("h2", "month-name", m.name));
      head.append(el("span", "month-num", String(month).padStart(2, "0")));
      card.append(head);

      const list = el("ul", "month-list");
      const inMonth = people.filter((p) => p.month === month);
      inMonth.forEach((p) => {
        const li = el("li", "person");
        const past = month < curMonth || (month === curMonth && p.day < curDay);
        if (past) li.classList.add("is-past");
        if (month === curMonth && p.day === curDay) li.classList.add("is-today");
        if (nextKeys.has(`${p.month}-${p.day}-${p.name}`)) li.classList.add("is-next");
        const row = gcalLink(p, daysUntil(p, today).date, "person-link");
        row.append(el("span", "day", String(p.day)));
        const who = el("span", "who");
        who.append(el("span", "name", p.name));
        const age = ageLine(p, today);
        if (p.nick || age) {
          const meta = el("span", "meta");
          if (p.nick) meta.append(el("span", "nick", p.nick));
          if (p.nick && age) meta.append(document.createTextNode(" · "));
          if (age) meta.append(el("span", "age", age));
          who.append(meta);
        }
        if (p.died) li.classList.add("is-gone");
        row.append(who);
        const icon = el("span", "gcal-icon");
        icon.innerHTML = CAL_ICON;
        row.append(icon);
        li.append(row);
        list.append(li);
      });
      if (!inMonth.length) list.append(el("li", "empty", "Personne ce mois-ci"));
      card.append(list);
      cal.append(card);
    });

    document.getElementById("count").textContent =
      `${people.length} anniversaires · touchez un nom pour l'ajouter à Google Agenda`;
  }

  async function main() {
    try {
      const res = await fetch("anniversaires.txt", { cache: "no-cache" });
      if (!res.ok) throw new Error(res.status);
      const people = parse(await res.text());
      const today = todayUTC();
      const next = renderNext(people, today);
      renderCalendar(people, today, next);
      fitNames();
      document.fonts?.ready.then(fitNames);
    } catch (e) {
      document.getElementById("next").replaceChildren(
        el("p", "next-loading", "Impossible de charger anniversaires.txt"));
      console.error(e);
    }
  }

  // Keep every name on one line: shrink the text a little when it overflows,
  // and only let it wrap if it still doesn't fit at the smallest size.
  const FIT_MIN = 0.78; // rem
  function fitNames() {
    document.querySelectorAll(".person .name").forEach((n) => {
      n.style.fontSize = "";
      n.classList.remove("wrap");
      let size = parseFloat(getComputedStyle(n).fontSize) / 16;
      while (n.scrollWidth > n.clientWidth + 1 && size > FIT_MIN) {
        size = Math.max(FIT_MIN, size - 0.04);
        n.style.fontSize = size + "rem";
      }
      if (n.scrollWidth > n.clientWidth + 1) n.classList.add("wrap");
    });
  }
  let fitTimer;
  addEventListener("resize", () => { clearTimeout(fitTimer); fitTimer = setTimeout(fitNames, 80); });

  function initThemeToggle() {
    const btn = document.getElementById("theme-toggle");
    const root = document.documentElement;
    const label = () => btn.setAttribute("aria-label",
      root.dataset.theme === "dark" ? "Passer en mode clair" : "Passer en mode sombre");
    label();
    btn.addEventListener("click", () => {
      root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
      localStorage.setItem("theme", root.dataset.theme);
      label();
    });
    // Follow the system setting until the user picks one.
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", (e) => {
      if (localStorage.getItem("theme")) return;
      root.dataset.theme = e.matches ? "dark" : "light";
      label();
    });
  }

  document.getElementById("year").textContent = new Date(todayUTC()).getUTCFullYear();
  initThemeToggle();
  main();
})();
