import assert from 'node:assert/strict';

// Verify the names that Chromium actually exposes, including those generated
// from labels, and the order in which nested dialogs give focus back.
export async function accessibility(page, url, mobile) {
  const cdp = await page.context().newCDPSession(page);
  const records = [];
  const roles =
    /^(Canvas|image|button|dialog|slider|combobox|navigation|link|heading|checkbox|textbox)$/i;
  const key = (value) => page.keyboard.press(value);
  const action = (name) => '[data-action="' + name + '"]';
  async function focused(selector) {
    await page.waitForFunction((selector) => document.activeElement?.matches(selector), selector);
  }
  async function enter(selector) {
    const item = page.locator(selector).first();
    assert(await item.isVisible());
    await item.focus();
    await focused(selector);
    await key('Enter');
  }
  async function capture(state, focus, dialog = false) {
    await focused(focus);
    const { nodes } = await cdp.send('Accessibility.getFullAXTree');
    const names = nodes
      .filter((n) => !n.ignored && roles.test(n.role.value))
      .map((n) => ({ role: n.role.value, name: n.name?.value?.trim() }));
    assert(
      names.some((n) => n.role === 'button'),
      state + ' has no accessible buttons',
    );
    assert.equal(names.filter((n) => n.role === 'dialog').length, dialog ? 1 : 0, state);
    for (const node of names) assert(node.name, state + ' has an unnamed ' + node.role);
    records.push({ state, focus, names });
  }
  try {
    await cdp.send('Accessibility.enable');
    await page.goto(url + '&view=3' + (mobile ? '&lang=en' : ''));
    await page.waitForSelector('.ready[data-station="3"]');
    await key('Tab');
    await capture('court', '#world');
    await key('Tab');
    await focused('#back');
    await key('Shift+Tab');
    await focused('#world');
    for (const name of ['guide', 'layers', 'flow', 'read']) {
      await enter(action(name));
      await capture(name, action('close'), true);
      if (name === 'read') {
        await enter(action('frame'));
        await capture('plate', '#sheet-exit', true);
        await enter('#mark-detail');
        await capture('detail', '#mark-detail', true);
        await key('Escape');
        await capture('back-plate', action('frame'), true);
      }
      await key('Escape');
      await capture('back-' + name, action(name));
    }
    await enter(action('compare'));
    await capture('comparison', '#divider:enabled', true);
    await key('Escape');
    await capture('back-comparison', action('compare'));
    await enter('#magnify');
    await capture('figures', '.examining #world');
    await enter(action('figure-notes'));
    await capture('figure-notes', action('close'), true);
    await key('Escape');
    await focused(action('figure-notes'));
    await key('Escape');
    await capture('back-figures', '.ready:not(.examining) #world');
    return records;
  } finally {
    await cdp.detach();
  }
}
