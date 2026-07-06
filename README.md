<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Fit Bro AI

Fit Bro AI is a fitness-focused AI assistant experience built with React, TypeScript, Vite, Express, and Google Gemini-powered agents. The app lets users create a profile, lock it with a 4-digit PIN, recover access with a recovery word/email, and chat with specialized fitness agents for workouts, nutrition, and coaching guidance.

## What this project includes

- A modern onboarding flow with profile creation and security PIN setup
- Account sign-in and recovery using a recovery word/email plus PIN reset
- A chat-based interface with multiple AI agents:
  - Fit Bro for fitness plans and coaching
  - Gym Bro for high-energy workout motivation
  - Mr. Cook for nutrition and meal guidance
- Persistent chat history per user account stored in browser localStorage
- A lightweight Express server that proxies chat requests to the Python-based agent runtime

## Tech stack

- Frontend: React, TypeScript, Vite, Tailwind-style utility classes
- Backend: Express server for local development and API routing
- AI runtime: Python agents powered by Google ADK and Gemini
- Storage: Browser localStorage for profile and chat history

## Project structure

- [src/App.tsx](src/App.tsx) — main UI, onboarding, login, chat experience, and persistence logic
- [src/accountStore.ts](src/accountStore.ts) — account persistence helpers for profile data
- [server.ts](server.ts) — Express server and chat API proxy
- [Fitbro/agent.py](Fitbro/agent.py) — agent definitions
- [Fitbro/run_agent.py](Fitbro/run_agent.py) — Python entry point for executing the agent runtime
- [package.json](package.json) — npm scripts and dependencies

## Prerequisites

- Node.js 20+ recommended
- Python 3.10+ recommended
- A Google Gemini API key

## Setup

1. Open the project folder:
   ```powershell
   cd C:\Users\baigm\Downloads\fit-bro-ai-3.0\fit-bro-ai-3.0
   ```
2. Install frontend dependencies:
   ```powershell
   npm install
   ```
3. Create a local environment file named [.env.local](.env.local) with your Gemini key:
   ```env
   GEMINI_API_KEY=your_api_key_here
   ```
4. If the Python agent dependencies are not already installed, install them as needed for your environment.

## Run locally

Start the app with:

```powershell
npm run dev
```

Then open the local URL shown in the terminal, typically http://localhost:3000.

## Build for production

```powershell
npm run build
```

## Notes

- Chat history is stored per signed-in account, so it remains available after logout and subsequent sign-in.
- The app uses browser localStorage, so clearing browser storage will remove saved sessions and profile data.
- The Python agent runtime expects the Gemini API key to be available in the environment.

## Troubleshooting

- If the app cannot connect to the AI backend, confirm that your Gemini API key is set correctly.
- If Python agent execution fails, verify that your Python environment can run the required ADK dependencies.
- If you see missing packages, run npm install again and ensure Node is up to date.
