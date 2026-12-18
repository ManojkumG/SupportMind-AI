# SupportMind AI

**Customer support that remembers.** A React demo workspace backed by FastAPI, Hindsight persistent memory, and Groq responses. Built for Hack with Hyderabad 4.0.

**Live website:** <https://support-mind-ai-znd3.vercel.app/>

## Demo features

- Maya Chen, James Okafor, Priya Sharma, and Arjun Mehta are synthetic demo profiles. James and Priya are pre-loaded with realistic past tickets (`.\.venv\Scripts\python.exe -m backend.seed`); Arjun starts with an empty memory bank to show the agent learning from the first chat.
- Customer history, conversation recall, and Memory Explorer read live data from each customer's Hindsight bank.
- Before Groq generates a reply, the dashboard shows the actual Hindsight recall. Memory Activity stays compact by default with recall, generation, and retention status, memory count, and customer bank ID; expand it to inspect customer and shared product memories.
- After generation, Memory Activity reports the actual outcomes of recall, reply generation, and Hindsight retention. The composer stays pinned below the conversation.
- Plain greetings such as “Hi” get a short greeting and are not recalled or retained as customer memories.
- Google OAuth has been removed. This is a local, single-operator hackathon demo without sign-in.
- API credentials stay in `backend/.env`; they are never sent to the browser.
- This demo has no real account, billing, or order system. The assistant must not invent account facts, approve refunds, or promise changes.

## Requirements

- Python 3.10 or newer.
- Node.js 20 or newer and npm.
- A Hindsight Cloud API key and Groq API key.

## Setup (Windows PowerShell)

From the project root:

```powershell
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example backend/.env
notepad backend/.env
npm install
```

Set these values in `backend/.env`:

```dotenv
GROQ_API_KEY=your_groq_api_key
GROQ_MODEL=openai/gpt-oss-120b
HINDSIGHT_BASE_URL=https://api.hindsight.ai
HINDSIGHT_API_KEY=your_hindsight_api_key
```

Keep both API keys in `backend/.env`. Do not add them to the frontend `.env` or commit the file.

## Run website and backend

Open two PowerShell terminals in the project folder.

Terminal 1, start FastAPI:

```powershell
.\.venv\Scripts\python.exe -m uvicorn backend.main:app --reload --port 8000
```

Terminal 2, start the website:

```powershell
npm run dev
```

Open <http://localhost:5173>. Vite sends `/api` requests to the backend at `http://127.0.0.1:8000`. The API schema is available at <http://localhost:8000/docs>.

## Deploy frontend and backend with Vercel

The repository does not currently contain Vercel deployment configuration. The simplest generally available layout is two Vercel projects connected to this same GitHub repository:

1. Keep the existing frontend project rooted at the repository root (`.`) with the Vite framework preset.
2. In Vercel, add a second project from the same GitHub repository, name it for the API, and set **Root Directory** to `backend`. Vercel detects `main.py` as the FastAPI entry point and installs `backend/requirements.txt`. Python 3.12 is pinned in `backend/.python-version`.
3. In the backend project's **Settings → Environment Variables**, add `GROQ_API_KEY`, `GROQ_MODEL`, `HINDSIGHT_API_KEY`, `HINDSIGHT_BASE_URL`, and `FRONTEND_ORIGINS`. `FRONTEND_ORIGINS` must be the exact HTTPS domain shown under the frontend project's **Settings → Domains**. Add a comma-separated list only if the frontend has multiple production domains. These values belong only in Vercel's backend environment settings; do not commit them.
4. Deploy the backend project and copy its deployment origin (for example, `https://your-api-project.vercel.app`). In the existing frontend project's **Settings → Environment Variables**, set `VITE_API_BASE_URL` to that origin, with no trailing slash. Redeploy the frontend so Vite bakes the new public API origin into the frontend build.
5. Verify the backend's `/api/status`, `/api/customers`, and `/docs` URLs. Then send a real support message and confirm Memory Activity reports Hindsight recall, Groq generation, and retention. `/api/status` only checks that key values exist.

For local development, leave `VITE_API_BASE_URL` unset; the existing Vite proxy continues to call `http://127.0.0.1:8000`. The API helper adds the production origin only when that variable is set.

For the Vite frontend deployed on Vercel, add `VITE_API_BASE_URL` in **Project → Settings → Environment Variables**, set it to the Render backend's HTTPS origin (for example, `https://your-backend.onrender.com`, without a trailing slash), and redeploy. `.env.production.example` shows the variable's local production-build format. This URL is public frontend configuration; keep Groq and Hindsight keys only in the backend environment.

Vercel Services can put a Vite frontend and FastAPI backend in one project, but that feature currently requires access to Vercel's private beta. The separate-project setup above uses standard Vercel Git integration and still deploys both projects from the same repository. A frontend and backend may be connected to the same GitHub account; Vercel needs repository access, not matching email addresses.

**Access control before public deployment:** this hackathon backend currently has no sign-in or authorization. CORS restricts which browser origins can read API responses; it does not stop direct requests to the API. Do not expose the API publicly with real customer data or production credentials until backend authentication and authorization are added (or the deployment is otherwise access-protected in a way the frontend can use).

## Deploy the backend on Render

For a Render Web Service with **Root Directory** set to `backend` (which matches the current Render traceback), set:

- **Build Command:** `pip install -r requirements.txt`
- **Start Command:** `python -m uvicorn main:app --host 0.0.0.0 --port $PORT`

The backend requirements include Uvicorn, which Render needs to run this start command. Add the same server-side environment variables listed in the Vercel backend steps above, including `FRONTEND_ORIGINS`. If you use the repository root as Render's Root Directory instead, use `pip install -r backend/requirements.txt` and `python -m uvicorn backend.main:app --host 0.0.0.0 --port $PORT`.

## Returning-customer judging flow

1. Choose **Maya Chen** and click **Report an email issue**. Wait for the reply. The collapsed Memory Activity row shows the real stage results, recalled-memory count, and Maya's bank ID.
2. Expand **Memory Activity** to inspect the customer memories and shared product memories returned by Hindsight for that reply. Collapse the panel to give the conversation more space.
3. Click **James Okafor**, then return to Maya. The chat view resets, but Maya's Hindsight memories remain stored.
4. Click **Ask as a returning customer**. Hindsight recalls Maya's previous email issue before Groq generates the follow-up. Expand Memory Activity to inspect the recalled context and confirm each stage's actual status.
5. Open **Memory explorer** to inspect Maya's persisted conversation. Select James or Priya to see their separate banks.
6. To demonstrate isolation, ask James about Maya's email problem. James's recall uses only his private bank and the shared product bank.

A plain greeting such as **Hi** receives a short greeting without Hindsight recall or retention, so it does not create noisy customer memories or an activity panel.

Retention is synchronous. If a retain operation fails, the assistant response remains visible and the UI marks **Memory Retained** as failed with the backend error. It does not claim the memory was saved.

## Chat request flow

For support messages, the frontend first calls `POST /api/recall` with the selected customer ID and message. It displays the returned customer bank, shared product bank, and recalled memories, then sends the returned one-use recall token to `POST /api/chat`. The backend uses that same recall for Groq generation and retains the resulting conversation in the selected customer's bank. The compact activity row updates from the backend's actual stage results.

Chat history entries contain only string `role` and `content` fields (`user` or `assistant`). Frontend display metadata is excluded, and the backend ignores additional fields, preventing nested UI objects from causing FastAPI string-validation errors.

## Memory and data model

There is no PostgreSQL database in this demo. Customer profile records are three synthetic objects defined in `backend/main.py`; conversation memory and product knowledge are stored in Hindsight Cloud.

| Hindsight bank | Contents | Scope |
| --- | --- | --- |
| `supportmind_cus_maya` | Maya's conversation and feedback memories | Maya only |
| `supportmind_cus_james` | James's conversation and feedback memories | James only |
| `supportmind_cus_priya` | Priya's conversation and feedback memories | Priya only |
| `supportmind_product_knowledge` | Approved general product facts and policies | Shared; no customer data |

The backend builds each private bank ID from the server-side customer allowlist. Recall only searches the selected customer's bank plus shared product knowledge; retention writes to that customer's bank. A short-lived, one-use recall token ties the displayed recall to the same reply-generation request.

## API endpoints

- `GET /api/status` — reports whether the two API keys are configured (not whether the services have passed a live request).
- `GET /api/customers` — the three synthetic demo profiles.
- `GET /api/memories/{customer_id}` — persisted Hindsight memories for one allowlisted customer.
- `POST /api/recall` — recalls customer and product context and returns the bank IDs plus a short-lived token.
- `POST /api/chat` — uses that recall context for Groq generation, then retains the conversation in the selected customer's bank.
- `POST /api/feedback` — retains feedback in the selected customer's bank.

## Verification

```powershell
.\.venv\Scripts\python.exe -m compileall backend
npm run build
```

For the live integration check, use the returning-customer judging flow above. A successful `/api/status` only confirms that keys are present; the recall, Groq, and retain stage results show whether the live operations succeeded.

## Troubleshooting

- **Backend unavailable / connection refused:** start FastAPI in terminal 1 and confirm it is listening on port 8000.
- **Memory or AI service not configured:** check the corresponding entry in `backend/.env`, then restart FastAPI.
- **Hindsight authentication or recall error:** verify the API key and base URL in Hindsight Cloud.
- **Groq error or rate limit:** verify the model name and Groq account limits.
- **Port conflict:** change the Uvicorn port and the `/api` proxy target in `vite.config.js` together.
- **Production deployment:** this no-auth build is intended for a local judging demo. Add agent authentication and authorization before exposing it publicly or connecting real customer data.
