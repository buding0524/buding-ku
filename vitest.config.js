// vitest.config.js
export default {
  test: {
    globals: true,
    environment: 'node',
    include: ['test/**/*.test.js'],
    // Worker threads work in restricted environments where spawning a child
    // process for the default forks pool is not permitted.
    pool: 'threads'
  }
}
