chrome.runtime.onMessage.addListener(async (row, sender) => {
  if (!sender.tab || sender.url.split(/[?#]/)[0].replace(/\/$/, "") !== row.url)
    return;
  const old = (await chrome.storage.local.get(row.url))[row.url];
  if (!old || old === row.price) return;
  const tabId = sender.tab.id;
  await chrome.action.setBadgeText({
    tabId,
    text: old > row.price ? "DOWN" : "UP",
  });
  await chrome.action.setTitle({
    tabId,
    title:
      "Previously £" +
      old.toLocaleString("en-GB") +
      ". Click to review the new price.",
  });
});
chrome.action.onClicked.addListener(async (tab) => {
  const row = await chrome.tabs.sendMessage(tab.id, {}).catch(() => null);
  if (!row) {
    await chrome.action.setBadgeText({ tabId: tab.id, text: "?" });
    await chrome.action.setTitle({
      tabId: tab.id,
      title: "Open or reload a supported sale listing with a visible price.",
    });
    return;
  }
  const old = (await chrome.storage.local.get(row.url))[row.url];
  await chrome.storage.local.set({ [row.url]: row.price });
  await chrome.action.setBadgeText({ tabId: tab.id, text: "" });
  await chrome.tabs.create({
    url:
      "https://harrydbarnes.github.io/ShallWeMove/#watch=" +
      encodeURIComponent(JSON.stringify([{ ...row, old }])),
  });
});
