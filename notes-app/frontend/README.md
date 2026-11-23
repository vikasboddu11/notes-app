# Notes frontend

React and Vite frontend for the Notes application.

## Run locally

1. Start the backend and MongoDB using the instructions in `../backend/README.md`.
2. Copy `.env.example` to `.env` if needed and set `VITE_API_URL` to the API base URL, including `/api` (for example, `https://<backend-host>/api`). The frontend normalizes a missing or repeated `/api` suffix.
3. Install dependencies and start Vite:

   ```sh
   npm install
   npm run dev
   ```

Open `http://localhost:5173`. Authentication uses HTTP-only cookies, so the API must allow the frontend origin and credentialed requests.

For Render, set `VITE_API_URL` on the frontend service to `https://notes-backend-new.onrender.com/api` and redeploy the frontend. Vite embeds `VITE_*` variables during the build, so changing the service variable alone does not update an already-built deployment.

## Features

- Register, sign in, restore a session, and log out.
- Create, list, search, update, and delete notes belonging to the signed-in user.
