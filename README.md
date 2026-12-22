# Wall

A minimal take on the 2008 Facebook Wall. Type a message, press **Share**, and it lands at the top of a live feed for everyone viewing the page.

Built with **Next.js 15**, **React 19**, **Tailwind CSS 4** and **Supabase**, deployed on **Vercel**.

## Features

- Write a message (up to 280 characters, with a live counter) and press **Share**
- Posts are stored in a Supabase `posts` table and shown newest first (latest 50)
- Live feed via Supabase Realtime: new posts appear in every open tab without a refresh
- Optional photo on a post, uploaded to Supabase Storage (resized in the browser first, so it stays fast on phones)
- No login: each post carries the name you type (remembered on your device)
- Responsive layout, tuned for 390px phones up to desktop

## Data model

`public.posts`

| column       | type         | notes                          |
| ------------ | ------------ | ------------------------------ |
| `id`         | uuid         | primary key                    |
| `author`     | text         | 1–40 characters                |
| `message`    | text         | up to 280 characters           |
| `image_url`  | text         | optional, public Storage URL   |
| `created_at` | timestamptz  | defaults to `now()`            |

Row Level Security allows anyone to read and insert posts (no updates or deletes). Photos go to the public `wall-photos` bucket (images only, 5 MB cap). The full setup is in [`supabase/schema.sql`](supabase/schema.sql).

## Run locally

```bash
cp .env.example .env.local   # add your Supabase URL and publishable (anon) key
npm install
npm run dev
```

Then run `supabase/schema.sql` in the Supabase SQL editor once.

## Deploy

Import the repo on Vercel, add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` as environment variables, and deploy.
