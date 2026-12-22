import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { runCli } from './cli.js'

export { CartError, ShoppingCart } from './shoppingCart.js'
export { runCli, parseQuantity } from './cli.js'
export { products } from './products.js'

/**
 * Application entry point. Keeping this separate from the module exports
 * means tests can import the domain code without starting the CLI.
 */
export async function main () {
  try {
    await runCli()
  } catch (error) {
    console.error('An unexpected error occurred:', error)
    process.exitCode = 1
  }
}

const entryPath = process.argv[1]
const entryUrl = entryPath === undefined ? null : pathToFileURL(resolve(entryPath)).href
const isMain =
  entryUrl !== null &&
  (process.platform === 'win32'
    ? entryUrl.toLowerCase() === import.meta.url.toLowerCase()
    : entryUrl === import.meta.url)

if (isMain) {
  await main()
}
