import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { question } from "@principal/contracts/inbox";
import { chromium } from "playwright";
import { expect, it, onTestFinished } from "vitest";
import { startTestWorker } from "../src/testing/worker.ts";

it("answers a disconnected agent, isolates other connections and revokes access", async () => {
  const secret = crypto.randomUUID();
  const worker = await startTestWorker({
    webAssets: true,
    // biome-ignore lint/style/useNamingConvention: Cloudflare binding name.
    vars: { SETUP_SECRET: secret },
  });
  onTestFinished(() => worker.dispose());
  const browser = await chromium.launch();
  onTestFinished(() => browser.close());
  const page = await browser.newPage();
  const owner = {
    name: "Test owner",
    email: "owner@example.test",
    password: crypto.randomUUID(),
  };
  const setup = (setupSecret: string, email = owner.email) =>
    fetch(new URL("/api/session/sign-up", worker.origin), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...owner, email, setupSecret }),
    });
  expect((await setup("incorrect")).status).toBe(403);
  await page.goto(worker.origin);
  await page.getByRole("link", { name: "Create an account" }).click();
  await page.getByLabel("Installation setup secret").fill(secret);
  await page.getByLabel("Name", { exact: true }).fill(owner.name);
  await page.getByLabel("Email", { exact: true }).fill(owner.email);
  await page.getByLabel("Password", { exact: true }).fill(owner.password);
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByRole("heading", { name: "Inbox", exact: true }).waitFor();
  expect((await setup(secret, "second@example.test")).status).toBe(409);
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.getByLabel("Email", { exact: true }).fill(owner.email);
  await page.getByLabel("Password", { exact: true }).fill(owner.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  async function connect(label: string): Promise<string> {
    await page.getByLabel("Connection name").fill(label);
    await page.getByRole("button", { name: "Create connection" }).click();
    const value = await page.getByLabel("Bearer token").inputValue();
    await page.getByRole("button", { name: "Done" }).click();
    return value;
  }
  const source = await connect("Release agent"),
    other = await connect("Second agent");
  const clientFor = async (token: string): Promise<Client> => {
    const client = new Client({ name: "acceptance", version: "1" });
    await client.connect(
      new StreamableHTTPClientTransport(new URL("/api/mcp", worker.origin), {
        requestInit: { headers: { Authorization: `Bearer ${token}` } },
      }),
    );
    return client;
  };
  const agent = await clientFor(source);
  expect((await agent.listTools()).tools.map((t) => t.name).sort()).toEqual([
    "get_request",
    "submit_question",
  ]);
  const input = {
    retryReference: "release-1",
    title: "Release window",
    question: "Which day should the release go out?",
  };
  const ask = (args: typeof input) =>
    agent.callTool({ name: "submit_question", arguments: args });
  const first = question.parse((await ask(input)).structuredContent);
  expect(first.status).toBe("pending");
  expect(question.parse((await ask(input)).structuredContent).reference).toBe(
    first.reference,
  );
  expect((await ask({ ...input, title: "Other" })).isError).toBe(true);
  await agent.close();
  await page.getByRole("button", { name: "Refresh" }).click();
  await page.getByLabel("Your answer").fill("Tuesday morning");
  await page.getByRole("button", { name: "Send answer" }).click();
  await page.getByText("Tuesday morning", { exact: true }).waitFor();
  await page.reload();
  await page.getByText("Tuesday morning", { exact: true }).waitFor();
  const read = (client: Client) =>
    client.callTool({
      name: "get_request",
      arguments: { reference: first.reference },
    });
  const stranger = await clientFor(other);
  expect((await read(stranger)).isError).toBe(true);
  await stranger.close();
  const resumed = await clientFor(source);
  expect(question.parse((await read(resumed)).structuredContent)).toMatchObject(
    { ...first, status: "responded", answer: "Tuesday morning" },
  );
  const row = page.getByRole("listitem").filter({ hasText: "Release agent" });
  await row.getByRole("button", { name: "Revoke" }).click();
  await row.getByText("Revoked", { exact: true }).waitFor();
  await expect(read(resumed)).rejects.toThrow(/401/);
  await resumed.close();
});
