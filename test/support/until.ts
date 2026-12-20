/** Waits until `check` is true, and fails after `ms`. */
export const until = async (check: () => boolean, ms = 5000) => {
  for (const end = Date.now() + ms; !check(); await new Promise((r) => setTimeout(r, 5)))
    if (Date.now() > end) throw new Error('timed out')
}
