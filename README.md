# Padmavathi Travels Website

A responsive, static travel-agency website. GitHub Pages hosts the pages; Supabase provides the car catalogue, customer reviews, and admin sign-in.

## Features

- Home, About, Services, Vehicles, Reviews, and Contact sections
- Click-to-call and WhatsApp links configured for the agency
- Public car catalogue showing available cars, optional photos, seating, luggage, and descriptions
- Admin dashboard to add, edit, show/hide, and delete cars, with camera capture or image upload for vehicle photos
- Customer reviews are submitted as pending and appear publicly only after admin approval
- Admin dashboard to approve, reject, and delete reviews
- Owner-only dashboard to grant or remove admin access and delete user accounts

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
5. In **Authentication → Users**, create the business owner's account and confirm its email.
6. Open `supabase-update.sql`. Replace `owner@example.com` with the owner's email in the owner setup statement, then run the entire file in the same Supabase project's SQL Editor. This adds owner/admin roles, owner-only account management functions, and the public `vehicle-photos` storage bucket with admin-only upload policies.

The owner account is the only one that must be assigned through SQL, as a one-time secure bootstrap. After that, staff can create accounts using **New staff member? Create an account** on `admin.html`. The owner can grant admin access by entering the staff account's email in **Team & access**. The owner can also remove admin access or delete accounts there. Only owners can manage users; admins can manage cars and reviews.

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
2. Use **Manage cars** to add a car. Name is required; seats, luggage, description, and a photo are optional. Choose **Take photo** to use a device camera or **Upload picture** to select an image. Photos are resized and uploaded to Supabase Storage when you save the car.
3. Edit details, mark a car available/unavailable, or delete it from the Cars catalogue.
4. Available cars appear in the public Vehicles section. Unavailable cars remain in the admin catalogue but are hidden publicly.

Vehicle photos are stored in the `vehicle-photos` bucket. The owner/admin must run `supabase-update.sql` after `supabase.sql` for photo uploads and owner management to work.

### Moderate reviews

1. Submit a test review from the public Reviews section.
2. Sign in at `admin.html` and approve it. New reviews start as pending and are not shown publicly until approved.
3. Approved reviews appear publicly without visitors signing in. Pending and rejected reviews remain hidden.
4. Delete test reviews before launch if you do not want them retained.

If reviews or available cars fail to load for signed-out visitors, rerun `supabase-update.sql` in the Supabase SQL Editor to apply the public-read policy fixes.

## Publish with GitHub Pages

The ZIP is not published directly. Extract it and push the website files to the root of a GitHub repository. The repository root should contain `index.html`, `admin.html`, `app.js`, `admin.js`, `styles.css`, `styles-additions.css`, `config.js`, `supabase.sql`, `supabase-update.sql`, `sitemap.xml`, `robots.txt`, and this README.

In GitHub, open the repository's **Settings → Pages**:

1. Under **Build and deployment**, choose **Deploy from a branch**.
2. Select branch `main` and folder `/(root)`, then save.
3. Wait for the deployment. GitHub displays the published URL in the Pages settings.
4. Add that URL to Supabase's allowed Redirect URLs, then test the public site and admin sign-in at the deployed address.

The admin page is publicly reachable, but only Supabase users listed in `public.admins` can manage data. Never commit passwords, service-role keys, or private customer information.

## Search engine setup

The public home page includes canonical, search and social-sharing metadata plus LocalBusiness structured data for Tirupati, Andhra Pradesh. `sitemap.xml` and `robots.txt` are served from the repository root; the admin page is marked `noindex`.

The configured free canonical URL is `https://hemanth4561.github.io/padmavathi-travels/`. If you later connect a custom domain, update the canonical URL, structured data and `sitemap.xml` to match it. GitHub Pages hosting and Google Search Console are free; a custom domain name normally has a recurring registrar fee. Submit the sitemap URL (`https://hemanth4561.github.io/padmavathi-travels/sitemap.xml`) in Google Search Console after the site is published. Search indexing and ranking are not immediate or guaranteed.

## Before launch

- Replace sample agency details and confirm the phone and WhatsApp numbers are correct.
- Confirm Supabase tables and RLS policies are set up in the same project as `config.js`.
- Test admin sign-in, car management, review moderation, and contact links on desktop and mobile.
- Public review submissions can attract spam; CAPTCHA or another anti-abuse measure is not included.
- Supabase and GitHub free-tier limits and terms can change. Review current limits before relying on them for business-critical use.