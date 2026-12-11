import { expect, it, onTestFinished } from "vitest";
import { createAppTestHarness } from "../../test/harness.ts";
import { inboxApi } from "./redux.ts";

it("loads an agent's pending question into the owner inbox", async () => {
  const app = createAppTestHarness();
  onTestFinished(() => app.dispose());
  const value = {
    reference: "a2fccb42-3145-4670-b1a0-294247a19f82",
    title: "Release",
    question: "Which version?",
    source: "Build agent",
    status: "pending",
    answer: null,
    createdAt: 1,
  };
  app.http.get("/api/inbox").reply(200, { requests: [value], connections: [] });
  const result = await app
    .dispatch(inboxApi.endpoints.inbox.initiate())
    .unwrap();
  expect(result.requests).toEqual([value]);
});
