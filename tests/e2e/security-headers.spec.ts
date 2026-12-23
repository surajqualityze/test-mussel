import { expect, test } from "@playwright/test";

// SECURITY §4. The other browser tests load every surface under this policy and fail on a console error.
test("every surface sends the security headers", async ({ request }) => {
  for (const path of ["/", "/login", "/admin/login", "/trainer", "/trainer/invite", "/app", "/no-such-page"]) {
    const headers = (await request.get(path)).headers();
    expect(headers["content-security-policy"], path).toContain("frame-ancestors 'none'");
    expect(headers["content-security-policy"], path).toContain("default-src 'self'");
    expect(headers["content-security-policy"], path).not.toContain("unsafe-eval");
    expect(headers["strict-transport-security"], path).toContain("max-age=");
    expect(headers["permissions-policy"], path).toContain("camera=(self)");
    expect(headers, path).toMatchObject({ "x-content-type-options": "nosniff", "referrer-policy": expect.stringMatching(/^(strict-origin-when-cross-origin|no-referrer)$/) });
    expect(headers["x-powered-by"], path).toBeUndefined();
  }
});
