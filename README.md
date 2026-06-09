# Nikki AI Chatbot

A friendly installable hybrid chatbot that runs in the browser.

## What It Does

- Responds instantly to predefined input patterns like greetings, thanks, goodbye, and identity questions.
- Retrieves answers from `data/knowledge.json` for FAQ-style questions.
- Includes a safe placeholder for a generative model integration.
- Can be installed as a personal browser app when served from localhost.

## How To Run

For simple use, open `index.html` in your browser.

For installable app mode, run `start-nikki-ai.ps1`, then open:

```text
http://127.0.0.1:8080/index.html
```

Click the `Install` button in the app, or use the browser install option in the address bar.

The app also supports `data/knowledge.json` when served from a local web server. Direct file opening may block JSON loading in some browsers, so `app.js` includes a built-in fallback knowledge base.

## How To Teach The Bot

Edit `data/knowledge.json` when you serve the app over HTTP, or edit `fallbackKnowledge` in `app.js` when you open `index.html` directly. Add entries like this:

```json
{
  "title": "Delivery",
  "tags": ["delivery", "shipping", "arrival"],
  "answer": "Delivery usually takes 3 to 5 business days."
}
```

Use clear tags that users are likely to type.

## Response Order

1. Predefined pattern matching in `app.js`
2. Retrieval from `data/knowledge.json`
3. Generative fallback in `generateReply()`

## Generative Model Integration

Do not put API keys in browser JavaScript. Replace `generateReply()` with a call to your own secure backend endpoint, then call your chosen model from that backend.

Example browser-side shape:

```js
async function generateReply(text, retrievalContext) {
  const response = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message: text, context: retrievalContext })
  });
  const data = await response.json();
  return data.answer;
}
```

## Test Prompts

- `hi`
- `What services do you offer?`
- `How do I book an appointment?`
- `What is your refund policy?`
- `How do you optimize instant responses?`
- `Tell me about something not in the knowledge base`
