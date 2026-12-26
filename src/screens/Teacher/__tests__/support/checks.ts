/** The check counter of the teacher tests. `done()` must be reached to pass. */
let passed = 0;
let running = '(none yet)';
process.exitCode = 1;
const watchdog = setTimeout(() => {
  console.error(`TIMEOUT: a check never settled: ${running}`);
  process.exit(1);
}, 90_000);
process.on('unhandledRejection', e => {
  console.error('UNHANDLED REJECTION', e);
  process.exit(1);
});

export async function check(name: string, fn: () => unknown) {
  running = name;
  try {
    await fn();
    passed += 1;
    console.log(`ok  ${name}`);
  } catch (e) {
    console.error(`FAIL ${name}`);
    throw e;
  }
}

export function done() {
  clearTimeout(watchdog);
  console.log(`\n${passed} checks passed`);
  process.exit(0);
}

export function main(body: () => Promise<void>) {
  body()
    .then(done)
    .catch(e => {
      console.error(e);
      process.exit(1);
    });
}
