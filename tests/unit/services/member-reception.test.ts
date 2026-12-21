import { it, expect, vi } from "vitest";
import { demo, gymId } from "./helpers";

it("only accepts the current, unused demo pass from its own member", async () => {
  const d = demo();
  await d.signIn("memberA");
  const service = d.services.attendance;
  const first = await service.issueDemoPass(gymId,null);
  const next = await service.issueDemoPass(gymId,null);
  await expect(service.simulateReception(gymId,first.id)).rejects.toMatchObject({code:"FORBIDDEN"});
  await d.signIn("memberB");
  await expect(service.simulateReception(gymId,next.id)).rejects.toMatchObject({code:"FORBIDDEN"});
  await d.signIn("memberA");
  const last = await service.issueDemoPass(gymId,null);
  await service.simulateReception(gymId,last.id);
  await expect(service.simulateReception(gymId,last.id)).rejects.toMatchObject({code:"FORBIDDEN"});
});

it("rejects a pass at the 30-second expiry boundary", async () => {
  const d = demo();
  await d.signIn("memberA");
  const service = d.services.attendance;
  const pass = await service.issueDemoPass(gymId,null);
  const now = vi.spyOn(Date,"now").mockReturnValue(pass.issued+30000);
  try {
    await expect(service.simulateReception(gymId,pass.id)).rejects.toMatchObject({code:"FORBIDDEN"});
  } finally { now.mockRestore(); }
});

it("blocks pending devices and invalidates passes issued before a phone change", async () => {
  const d = demo();
  await d.signIn("memberA");
  const service = d.services.attendance;
  const old = await service.issueDemoPass(gymId,null);
  await service.simulatePhoneChange(gymId,"new");
  await expect(service.issueDemoPass(gymId,null)).rejects.toMatchObject({code:"FORBIDDEN"});
  await service.simulatePhoneChange(gymId,"verify");
  await expect(service.simulateReception(gymId,old.id)).rejects.toMatchObject({code:"FORBIDDEN"});
  await expect(service.issueDemoPass(gymId,null)).resolves.toHaveProperty("id");
});
