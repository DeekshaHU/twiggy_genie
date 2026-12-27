# Twiggy Genie
## Run
1. Unzip the dataset into `data/`. Check its README against the field names in `src/data.js`.
2. `cp .env.example .env`, fill in any OpenAI-compatible provider with tool calling.
3. `npm install && node --env-file=.env src/server.js`
4. `npm test`, then `node --env-file=.env evals/run.js`

## Test token
    curl -X POST localhost:3000/api/eval/token -H 'Content-Type: application/json' -d '{"diet":"veg","allergens":["peanut"],"city":"Bangalore","budget":500}'

## MCP
MCP Inspector (`npx @modelcontextprotocol/inspector`): Streamable HTTP, URL `<host>/mcp`, header `Authorization: Bearer <token>`.

## Deploy (e.g. Render)
Build `npm install`, start `npm start`, set the LLM variables, commit `data/`. State lives in `state.json`, so it resets when the disk does.

## Eval results
Paste the table from your own run here.
