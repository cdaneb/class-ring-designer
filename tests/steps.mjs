// The ring options are grouped into steps. Open the one that holds a control before using it.
export async function openStep(page, name) {
  const tab = page.getByRole('tab', { name, exact: true })
  if ((await tab.getAttribute('aria-selected')) !== 'true') await tab.click()
}
export async function choose(page, step, name) {
  await openStep(page, step)
  await page.getByRole('button', { name, exact: typeof name === 'string' }).click()
}
export async function browse(page) {
  await openStep(page, 'Stone')
  await page.locator('.stone-controls .browse').click()
}
