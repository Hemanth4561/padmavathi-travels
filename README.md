# Padmavathi Travels — free starter website

A responsive static website with:
- Home, About, Services, Vehicles and Contact sections
- Call and WhatsApp links
- Supabase-backed customer reviews
- Reviews remain pending until an admin approves them
- Admin login and review moderation
- Supabase-backed cars catalogue
- Add, edit, availability and delete controls for cars

## 0. What you need

- A computer with a code editor (VS Code is recommended)
- A free GitHub account
- A free Supabase account
- Your agency's correct phone/WhatsApp number, address and real vehicle/service details

## 1. Run the website locally

1. Extract this folder.
2. Open the folder in VS Code.
3. Edit `config.js` with the agency's details.
4. For local testing, use VS Code's Live Server extension, or run:
   `python -m http.server 5500`
5. Open `http://localhost:5500`.

The pages and styling load locally. Call and WhatsApp links need real contact details. Reviews need Supabase setup below.

## 2. Create the free Supabase project

1. Sign up at https://supabase.com and create a project.
2. Choose a strong database password and save it securely.
3. Wait for the project to finish provisioning.
4. Open **Project Settings → API** (or API Keys).
5. Copy the Project URL and the publishable key / anon public key.
6. Put them into `config.js`:
   - `supabaseUrl`
   - `supabaseAnonKey`
7. Never put a `service_role` or secret key in browser JavaScript. Never publish it to GitHub.

## 3. Create the reviews database and security rules

1. In Supabase, open **SQL Editor → New query**.
2. Open `supabase.sql` from this project.
3. Copy all SQL into the editor and run it.
4. The SQL creates the `reviews` and `admins` tables and enables row-level security.
5. Do not disable RLS. Do not make the `admins` table publicly readable.

## 4. Create the first admin login

1. In Supabase, open **Authentication → Users**.
2. Choose **Add user** / **Create new user**.
3. Enter the agency owner's email and a strong password. Confirm the user if the dashboard offers that option.
4. Copy the new user's UUID.
5. Open **SQL Editor** and run this command, replacing the sample UUID with the exact UUID from the Auth Users page:

   `insert into public.admins (user_id) values ('PASTE-USER-UUID-HERE');`

6. Open `admin.html` on your website.
7. Sign in with that email and password.

Only users whose UUID is in `public.admins` can manage reviews. Do not share the admin password.

## 5. Update agency details

Edit `config.js`:

- `phoneDisplay`: how the phone number appears to people (e.g. `+91 98765 43210`)
- `phoneLink`: use `+91` followed by the real 10-digit mobile number
- `whatsappNumber`: use country code + number, digits only (India example format: `919876543210`)
- `location`: real business address or service area
- `mapsUrl`: paste the correct Google Maps share link
- Supabase URL and public/anon key as described above

Also edit `index.html`:
- Update services so they match what the agency actually offers.
- Update vehicle categories to match real available vehicles.
- Replace the page title and description if you change the agency name.
- Add real vehicle photographs later if desired. Do not present sample categories as guaranteed availability.

## 6. Test before publishing

Use two browser sessions:
1. Open the public site and submit a test review.
2. Confirm it says the review is awaiting approval.
3. Open `admin.html`, sign in, and approve the test review.
4. Refresh the public site and confirm the review appears.
5. Test reject and delete too.
6. Test call links on a phone and WhatsApp links with the correct agency number.
7. Delete test reviews before launch.

Check the website on a phone and desktop. Keep admin login details private.

## 7. Publish free using GitHub Pages

1. Create a GitHub account at https://github.com.
2. Create a new **public** repository, for example `padmavathi-travels`.
3. Upload the website files (`index.html`, `styles.css`, `config.js`, `app.js`, `admin.html`, `admin.js`) to the repository root.
4. In the repository, open **Settings → Pages**.
5. Under Build and deployment, choose **Deploy from a branch**.
6. Choose branch `main` and folder `/ (root)`, then Save.
7. Wait for GitHub Pages to publish. The site address will look like:
   `https://YOUR-GITHUB-USERNAME.github.io/padmavathi-travels/`
8. Open the published URL on a phone and test all features again.

The Supabase project URL and publishable/anon key are intended for browser use when Row Level Security is correctly configured. The SQL policies in this project restrict review access. Never commit passwords, service-role keys, secret API keys or private customer data.

## 8. Important free-tier and launch notes

- GitHub Pages hosts static files; Supabase provides the database and authentication.
- Free tiers have limits and terms that can change. Check current limits before relying on the site for business-critical traffic.
- A free GitHub Pages address is fine to start. A custom `.in` or `.com` domain normally costs money.
- This starter accepts text reviews only. Photo uploads, spam prevention, rate limiting, booking management and email notifications are not included yet.
- Public review forms can attract spam. For a production business site, add CAPTCHA or another anti-abuse control and monitor submissions.
- Keep Supabase backups and admin credentials secure.
- The site is a contact/enquiry website, not an automated booking confirmation system. The agency must confirm availability, fare and booking directly with the customer.
