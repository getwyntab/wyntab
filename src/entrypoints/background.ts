export default defineBackground(() => {
  // Open onboarding on install
  browser.runtime.onInstalled.addListener(({ reason }) => {
    if (reason === 'install') {
      browser.tabs.create({ url: browser.runtime.getURL('/onboarding.html') });
    }
  });

  browser.action.onClicked.addListener(async () => {
    const dashboardUrl = browser.runtime.getURL('/dashboard.html');

    try {
      // Use MV3 runtime.getContexts when available so `tabs` permission is not needed
      const runtimeWithContexts = browser.runtime as typeof browser.runtime & {
        getContexts?: (filter: {
          contextTypes?: string[];
          documentUrls?: string[];
        }) => Promise<Array<{ tabId?: number; windowId?: number }>>;
      };

      if (typeof runtimeWithContexts.getContexts === 'function') {
        const contexts = await runtimeWithContexts.getContexts({
          contextTypes: ['TAB'],
          documentUrls: [dashboardUrl],
        });
        const existing = contexts[0];
        if (existing?.tabId !== undefined && existing.tabId >= 0) {
          await browser.tabs.update(existing.tabId, { active: true });
          if (existing.windowId !== undefined && existing.windowId >= 0) {
            await browser.windows.update(existing.windowId, { focused: true });
          }
          return;
        }
      }
      await browser.tabs.create({ url: dashboardUrl });
    } catch {
      await browser.tabs.create({ url: dashboardUrl });
    }
  });
});
