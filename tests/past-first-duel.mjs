// Helper, not a test: a player past the first duel, so the bench tools are out (the first visit itself is first-visit.mjs).
export const pastFirstDuel = (page) => page.evaluate(() => {
  S.lastResult = { win: true, turns: 1, loot: { shard: 0, thread: 0, hide: 0 } };
  renderBench(); __coachUpdate();
});

/** Empty storage, fixed dice, first duel done. */
export const freshBench = async (page, url) => {
  await page.goto(url, { waitUntil: "load" });
  await page.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
  await page.reload({ waitUntil: "load" });
  await page.waitForTimeout(200);
  await page.evaluate(() => { Math.random = () => 0.99; });
  await pastFirstDuel(page);
};
