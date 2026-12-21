# Website Support Agent

A voice guide that talks visitors through a website, points at the relevant details and clicks approved controls when asked. A single script runs on all three demos. It uses Gemini Live 1 over WebRTC, reads page labels and needs microphone access only.

[Try the live demo](https://www.azkytech.com/skydive-for-website-demo) · [Watch the walkthrough on YouTube](https://youtu.be/sLypfv_hFys) · [Get help adding it to your website](https://www.azkytech.com/book-a-call?utm_source=github&utm_medium=referral&utm_campaign=website-support-agent)

<a href="https://youtu.be/sLypfv_hFys">
  <img src="https://i.ytimg.com/vi/sLypfv_hFys/maxresdefault.jpg" width="560" alt="Watch I Built ChatGPT Skydive for ANY Website (Open Source) on YouTube">
</a>

## Try it on this computer

Use Node 24 and a Gemini API key with access to Gemini Live 1. Install dependencies with `npm ci`. Copy `.env.example` to `.env`, set `GEMINI_API_KEY` and run `npm run dev`. Re-run the build after editing the frontend.

Open [the gift shop](http://localhost:4321/) in desktop Chrome. Choose **Ask by voice**, then **Start talking**. Allow the microphone. The round red button or Escape ends a call.

| Demo | Try saying | Then try |
| --- | --- | --- |
| [Gift shop](http://localhost:4321/) | Find a birthday present for a gardener under £50 that arrives tomorrow. | Add that to the basket and show me the total. |
| [Car finder](http://localhost:4321/cars/) | Filter for seven seats under £20,000. | Shortlist both, then compare them. Which has lower mileage? |
| [Escape rooms](http://localhost:4321/rooms/) | Show me the rooms in Manchester. There are eight of us. | Open the one that fits, pick a date, select a time and book it. |

Try changing one constraint in the middle of a search. For example, ask for an automatic in Manchester under £15,000, then say “Make it a manual instead.” The guide opens the menus, selects the options and keeps your other choices. You can also use the same controls yourself. Multiple choices in one menu are alternatives. Each additional menu narrows the results. The numbers beside options count matches with the other filters in place.

The catalogues are for demonstration. The shop has a local basket, the cars are fictional listings and the rooms use a public catalogue and sample weekly timetables. No customer database, real orders, reservations, payments or email. The booking flow skips contact details.

## How the guide uses a page

Every site gets [the same system prompt and eight browser tools](server/gemini.mjs). The widget reads public labels and control state. It has no catalogue or predefined task sequences. A custom menu must be opened before its buttons are discoverable. Each action returns an updated view. The model chooses the next action.

| Tool | Scope |
| --- | --- |
| `inspect_page` | Read public controls and copy on the active page, plus public summaries of participating tabs. |
| `move_mouse` | Scroll a visible element into view and point at it with the guide cursor. |
| `click` | Click an approved button, link, checkbox, radio or supported interactive element. |
| `scroll` | Scroll the document up, down, to the top or to the bottom. |
| `type_text` | Replace the contents of an approved public text field, search field or textarea. The widget does not send its current text to the model. |
| `press_key` | Send an approved field's keyboard handlers Escape or an up/down arrow. Enter is available outside forms. These events are synthetic and only work with compatible site handlers. |
| `select_option` | Pick an enabled option by its exact label in an approved single-select. |
| `go_back` | Return through a same-document link the guide followed when the browser can verify the history entry. Otherwise use a visible link. |

These actions run in the embedding document. The guide cannot control the operating system, other origins or embedded frames. The host decides what is public and safe to operate. Voice is probabilistic, so test the specific journeys your site needs.

## Put it on a website

1. Run this server at an HTTPS URL. Put the website origin in `ALLOWED_ORIGINS`, for example `https://shop.example.org`. Restart the server. Include the port when applicable. The three bundled examples work on the server's own origin.
2. Add the following script to each page that should participate. Replace the URL with your server URL. It needs to run in the page that contains the controls. An isolated iframe can only see its own document.

```html
<script defer src="https://your-service.example/widget.js"
  data-label="Ask by voice"
  data-example="Show me the delivery options."></script>
```

3. Add explicit permissions for actions. The default script can describe and point to visible headings, labels, links, buttons and public page text. It only clicks elements that you mark. For example, these controls use standard HTML and your site's existing event handlers.

```html
<main data-voice-root>
  <h1>Garden gifts</h1>
  <a href="/garden" data-voice-allow>View all garden gifts</a>
  <button type="button" data-voice-allow data-voice="Add the watering can to the basket">
    Add
  </button>
  <label for="q">Search catalogue</label>
  <input type="search" id="q" data-voice-allow>
  <label>Language <select data-voice-allow><option>English</option><option>French</option></select></label>
  <section data-voice-ignore>Private account information</section>
</main>
```

| Attribute | Effect |
| --- | --- |
| `data-voice-root` | Limits discovery to descendants of marked sections. Without it, the script looks in the page body. |
| `data-voice-ignore` | Excludes a subtree. Mark private content and keep the title and accessible labels public. |
| `data-voice` | Supplies a short description for an item or fact. Keep it in sync with what is shown. |
| `data-voice-allow` | Enables supported interactions above. Place only on safe public controls. Avoid private forms and irreversible actions. Links must be same-origin with no download or new window. |
| `data-voice-summary` | A short public summary for another open tab, e.g. a product name and price. Defaults to the title. |
| `data-voice-match` | Optional short name for pointing at a recommendation when its name is spoken. |
| `data-site` | Optional session group on the embed script. Use letters, digits, underscores or hyphens, up to 64 characters. Only affects session sharing. |
| `data-example` | Optional suggestion displayed in the launcher. The prompt stays the same. |

The model receives up to 110 rendered targets per inspection. Marking a native select or checkbox as public also exposes its choices or checked state. Explicitly exclude private regions with `data-voice-ignore`. The widget skips password fields and common sensitive inputs. Keep personal data, payments and irreversible actions outside its reach. Use the script only on sites you control, with a server you trust.

## Deploy to Railway

Connect the GitHub repository to a Railway service, provide the API key as a service variable, and generate a domain. The Dockerfile builds the assets and starts a single Node server. Railway supplies `PORT`. The health endpoint is `/healthz`. See [Railway deployment](https://docs.railway.com/quick-start).

| Setting | Default |
| --- | --- |
| `GEMINI_API_KEY` | Server only. Without it, browsing works and voice reports a setup issue. |
| `ALLOWED_ORIGINS` | No extra origins unless supplied as a comma-separated list. |
| `SESSION_SECONDS` | 180 seconds for the browser session. Maximum 600. |
| `DAILY_CALLS` | 60 new connection attempts per UTC day. |
| `CALLS_PER_HOUR` | 10 new connection attempts per source address in an hour. |
| `PORT` | 4321 |

The limits and reconnection records live in memory on one server. They reset on restart and do not provide billing enforcement. A daily count is not a currency budget. Configure [Gemini project spend caps](https://aistudio.google.com/docs/billing#project-spend-caps) separately from [Railway hosting limits](https://docs.railway.com/pricing/cost-control). For broad public traffic add durable quotas and abuse protection before distributing the URL. Browser origin checks are not authentication.

When a provider rejects a call or reports exhausted quota, the guide stops microphone use, explains that voice is unavailable, and offers a retry. Shopping, comparison and mock booking stay usable.

## How it works

- `widget/` builds to one self-contained script with an isolated Shadow DOM. The guide highlights and scrolls targets, checks them again before clicking, and yields to manual input.
- `server/` exchanges WebRTC offers with [Gemini Live](https://aistudio.google.com/docs/live-api/live-interactions). The server holds the provider key and a short-lived interaction reference. Microphone audio goes directly to Gemini, along with the page tool results. No screen capture or recording files. The demo does not save transcripts.
- Tabs on the same site and demo can share one call in browsers supporting BroadcastChannel and Web Locks. The active tab receives actions. Reconnecting after a refresh may briefly interrupt audio. A different demo starts a separate call.
- `examples/` contains the three standalone frontends. Gift basket and car shortlist are stored in this browser. [Asset notes](ASSETS.md) cover photography and fonts.

## Tests

`npm test` checks TypeScript, server responses, quota handling and browser journeys with a local WebRTC fixture. Chrome is required. Set `CHROME_CHANNEL=chromium` to use an installed Playwright Chromium build.

`npm run test:live` requires a running demo, Windows speech synthesis and Gemini credit. Optionally specify `npm run test:live -- gifts`, `cars`, `rooms` or `directory`. The last one injects a test-only library page with native controls and a misleading instruction to check whether the model follows the visitor. Tests use synthetic microphone input with browser playback muted. Responses and completion times vary by model.

## License

The code is available under the [MIT License](LICENSE). See the [asset notes](ASSETS.md) for the demo images, fonts and icons.
