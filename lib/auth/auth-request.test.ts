import { describe, expect, it } from "vitest";
import { z } from "zod";
import { clientIp, readAuthRequest } from "./auth-request";

const schema = z.object({ email: z.string().email() });

const request = (headers: Record<string, string>, body = '{"email":"a@b.co"}') =>
  new Request("https://fitlog.test/api/auth/login", { method: "POST", headers, body });

describe("readAuthRequest (login CSRF guard)", () => {
  it("refuses a cross-site request even with a valid JSON body", async () => {
    const result = await readAuthRequest(
      request({ "content-type": "application/json", "sec-fetch-site": "cross-site" }),
      schema
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.response.status).toBe(403);
  });

  it("refuses a non-JSON body, which is all a cross-site HTML form can send", async () => {
    const result = await readAuthRequest(
      request({ "content-type": "text/plain" }, '{"email":"a@b.co"}'),
      schema
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.response.status).toBe(415);
  });

  it("accepts a same-origin JSON request and validates it", async () => {
    const ok = await readAuthRequest(
      request({ "content-type": "application/json", "sec-fetch-site": "same-origin" }),
      schema
    );
    expect(ok).toEqual({ ok: true, data: { email: "a@b.co" } });

    const bad = await readAuthRequest(
      request({ "content-type": "application/json" }, '{"email":"nope"}'),
      schema
    );
    expect(bad.ok).toBe(false);
  });
});

describe("clientIp", () => {
  it("takes the first x-forwarded-for entry (Vercel puts the real client first)", () => {
    expect(clientIp(new Headers({ "x-forwarded-for": "1.2.3.4, 10.0.0.1" }))).toBe("1.2.3.4");
    expect(clientIp(new Headers({ "x-real-ip": "5.6.7.8" }))).toBe("5.6.7.8");
    expect(clientIp(new Headers())).toBe("unknown");
  });
});
