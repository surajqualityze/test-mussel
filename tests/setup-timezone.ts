// Lets the rule tests run under another machine time zone: `MH_TEST_TZ=Pacific/Kiritimati`.
// Set at runtime because Windows ignores most TZ values given at process start; Node applies
// a runtime change to process.env.TZ on every platform. Used by scripts/test-timezones.ts.
if (process.env.MH_TEST_TZ) process.env.TZ = process.env.MH_TEST_TZ;
