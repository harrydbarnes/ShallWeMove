const page = location.pathname;
function observe() {
  if (
    location.pathname !== page ||
    !/^\/(properties|for-sale\/details)\/\d+\/?$/.test(page)
  )
    return;
  const text = (
    document.querySelector("main") || document.body
  ).innerText.slice(0, 2500);
  const price = Number(
    text.match(/£\s*([\d,]{5,})\b/)?.[1].replaceAll(",", ""),
  );
  const name = document.querySelector("h1")?.innerText.trim() || document.title;
  const beds = Number(text.match(/(\d{1,2})\s*bed(?:room)?s?\b/i)?.[1] || 0);
  if (price >= 10000 && price <= 100000000)
    return {
      url: location.origin + page.replace(/\/$/, ""),
      name: name.slice(0, 150),
      price,
      beds,
    };
}
chrome.runtime.onMessage.addListener((_, sender, reply) =>
  reply(observe() || null),
);
setTimeout(() => {
  const row = observe();
  if (row) chrome.runtime.sendMessage(row);
}, 1800);
