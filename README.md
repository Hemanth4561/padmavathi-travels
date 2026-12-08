# Padmavathi Travels Website

A responsive, static travel-agency website. GitHub Pages hosts the pages; Supabase provides the car catalogue, customer reviews, and admin sign-in.

## Features

- Home, About, Services, Vehicles, Reviews, and Contact sections
- Click-to-call and WhatsApp links configured for the agency
- Public car catalogue showing available cars, optional photo URLs, seating, luggage, and descriptions
- Admin dashboard to add, edit, show/hide, and delete cars
- Customer reviews are submitted as pending and appear publicly only after admin approval
- Admin dashboard to approve, reject, and delete reviews

This is an enquiry website, not a booking system. It does not reserve cars, calculate fares, process payments, or send booking notifications. A car marked available is listed on the site; it does not represent live calendar availability.

## Requirements

- A GitHub account
- A Supabase project
- A browser and code editor
- A local static web server for testing (VS Code Live Server is one option)

## Configure the website

Edit `config.js` before publishing:

- `phoneDisplay`: phone number shown to visitors
- `phoneLink`: international phone number used by click-to-call, such as `+91` followed by the 10-digit number
- `whatsappNumber`: country code and number using digits only, such as `919876543210`
- `location` and `mapsUrl`: the agency's real location and map link
- `supabaseUrl` and `supabaseAnonKey`: the Supabase project URL and publishable/anon key

The publishable/anon key is intended for browser code. Never put a Supabase `service_role` key, database password, or other secret in `config.js` or GitHub. Row Level Security (RLS) must remain enabled as configured by `supabase.sql`.

## Set up Supabase

1. Create a Supabase project and wait for it to finish provisioning.
2. In the Supabase project settings, copy the Project URL and publishable key (or legacy anon public key) into `config.js`.
3. Open **SQL Editor** in Supabase.
4. Run the entire contents of `supabase.sql`. It creates the `reviews`, `admins`, and `vehicles` tables, enables RLS, and adds access policies.
5. In **Authentication → Users**, create the admin user. Confirm its email, or use the dashboard's option to create it as confirmed.
6. Add the user to the website admin list by running this SQL, replacing the email:

   ```sql
   insert into public.admins (user_id)
   select id
   from auth.users
   where lower(email) = lower('admin@example.com')
   on conflict (user_id) do nothing;
   ```

   Run this in the same Supabase project configured in `config.js`. If no row is inserted, check that the email matches a user in **Authentication → Users**.

Only users listed in `public.admins` can manage cars and reviews. Keep admin credentials private.

### Configure email confirmation redirects

In Supabase, open **Authentication → URL Configuration**. Set the Site URL to the deployed GitHub Pages URL and add the local and deployed URLs to the Redirect URLs list. For example:

- `http://localhost:5500/**` for local testing with Python's HTTP server
- `http://127.0.0.1:5500/**` if using that local address
- `https://YOUR-GITHUB-USERNAME.github.io/YOUR-REPOSITORY/**` for GitHub Pages

Use the actual local port and GitHub Pages path. A confirmation email link can expire; request a fresh one if needed.

## Run locally

Open the `padmavathi-travels` project folder in VS Code. Start a static server from that folder, which contains `index.html`:

- Use the VS Code **Live Server** extension and open `index.html`, or
- If Python is installed, run `py -m http.server 5500` in PowerShell. If `py` is unavailable, install Python or use Live Server.

Then visit `http://localhost:5500/`. Open `admin.html` at `http://localhost:5500/admin.html` to test the dashboard. Without a local server, Supabase sign-in and database requests may not work correctly.

## Use the website

### Manage cars

1. Sign in at `admin.html` with the confirmed Supabase admin account.
2. Use **Manage cars** to add a car. Name is required; seats, luggage, description, and a photo URL are optional.
3. Edit details, mark a car available/unavailable, or delete it from the Cars catalogue.
4. Available cars appear in the public Vehicles section. Unavailable cars remain in the admin catalogue but are hidden publicly.

Car photos must be reachable image URLs. The current site does not upload image files to Supabase Storage.

### Moderate reviews

1. Submit a test review from the public Reviews section.
2. Sign in at `admin.html` and approve or reject it.
3. Approved reviews appear publicly. Pending and rejected reviews do not.
4. Delete test reviews before launch if you do not want them retained.

## Publish with GitHub Pages

The ZIP is not published directly. Extract it and push the website files to the root of a GitHub repository. The repository root should contain `index.html`, `admin.html`, `app.js`, `admin.js`, `styles.css`, `config.js`, `supabase.sql`, and this README.

In GitHub, open the repository's **Settings → Pages**:

1. Under **Build and deployment**, choose **Deploy from a branch**.
2. Select branch `main` and folder `/(root)`, then save.
3. Wait for the deployment. GitHub displays the published URL in the Pages settings.
4. Add that URL to Supabase's allowed Redirect URLs, then test the public site and admin sign-in at the deployed address.

The admin page is publicly reachable, but only Supabase users listed in `public.admins` can manage data. Never commit passwords, service-role keys, or private customer information.

## Before launch

- Replace sample agency details and confirm the phone and WhatsApp numbers are correct.
- Confirm Supabase tables and RLS policies are set up in the same project as `config.js`.
- Test admin sign-in, car management, review moderation, and contact links on desktop and mobile.
- Public review submissions can attract spam; CAPTCHA or another anti-abuse measure is not included.
- Supabase and GitHub free-tier limits and terms can change. Review current limits before relying on them for business-critical use.