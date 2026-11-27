# RENT MATCH

A fresh mobile-first property rental marketplace built with React, Vite and Supabase.

## Local development
1. Install Node.js 20+.
2. Run `npm install`.
3. Add `.env.local`:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. Run `npm run dev`.
5. Run `npm run build` before deployment.

## Current functionality
- Email/password sign-up and sign-in
- House and shop listing feed, search and location filters
- Property listing form with up to five image/video uploads
- Property requirement requests
- Premium and agent package selection with manual payment proof submission
- Responsive Urdu/English interface

Google and Facebook OAuth require provider credentials in Supabase. Payment approval, agent verification, and admin moderation remain controlled by secure admin policies and need a dedicated admin workflow before public launch.
