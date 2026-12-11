# The first Principal journey

A self-hosted installation has one owner. They claim it using a one-time setup secret and sign in with email and password. Each agent has its own named, revocable bearer token. The first delivery covers a question with a free-text answer.

The agent submits the title, question and a retry reference over MCP. The Worker looks up the connection from the token digest and writes the question to D1. A unique constraint on connection and retry reference makes a repeated submission recover the same request reference. A different submission using that retry reference is refused.

The owner uses the authenticated browser inbox to read the question and its source. The first answer wins. Repeating that answer succeeds and a different answer is refused. When the client returns with its token and request reference, it sees the original question and the recorded response. The database records the first retrieval of an answered request. A revoked connection loses access, while the owner retains the conversation.

One D1 database owns the account, connections, requests and answers. It can enforce the single-owner constraint and decide which answer wins during a write. The initial customer is one person with several agents. Traffic volumes are unmeasured. The inbox currently fetches all requests on refresh. Measure the size and latency of that read during dogfooding and introduce pagination before expanding to larger histories. Durable Objects or live subscriptions would add a second coordination mechanism without serving a requirement in this slice.

The local acceptance test uses a real browser, MCP clients, Worker and D1. It checks refusal of a wrong setup secret and a second owner, duplicate submissions, changed retry input, reconnection, isolation between agents, and revocation. The source of the agreed scope is the Principal handoff and the owner’s confirmation of the identity model. Public directory listing, managed hosting and billing are later decisions.
