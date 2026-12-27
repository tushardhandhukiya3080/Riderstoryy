export const periods = [
  [0, "night"],
  [6, "morning"],
  [12, "afternoon"],
  [17, "evening"],
  [19, "night"],
] as const;
export const istOffset = 330 * 60000;

export function skyAt(now: number) {
  const local = new Date(now + istOffset);
  const hour = local.getUTCHours();
  const index = periods.findIndex(([start]) => start > hour);
  const phase = periods[index === -1 ? periods.length - 1 : index - 1][1];
  const until = index === -1 ? 30 : periods[index][0];
  local.setUTCHours(until, 0, 0, 0);
  return { phase, expires: local.getTime() - istOffset };
}

// Match the hydrated palette before the first paint, even with storage disabled.
export const initialSky = `(() => {
  if (/^\\/admin(?:\\/|$)/.test(location.pathname)) return;
  const now = Date.now();
  const hour = new Date(now + ${istOffset}).getUTCHours();
  const phase = ${JSON.stringify(periods)}.reverse().find(([h]) => hour >= h)[1];
  let dark = phase === "night";
  try {
    if (Number(localStorage.getItem("rs-theme-until")) > now)
      dark = localStorage.getItem("rs-theme") === "dark";
  } catch {}
  document.documentElement.dataset.sky = phase;
  document.documentElement.classList.toggle("night", dark);
})();`;
