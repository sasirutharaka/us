# Sasiru + Menuri

A private, phone-first site for two linked accounts. Each person has a birthday countdown and featured photos. Birthday and anniversary wishes unlock on the matching occasion and stay on the recipient's page. Shared photos are resized on the device and stored in Firebase Realtime Database; this version does not use Firebase Storage or Neon.

## Connect the existing Firebase project

The site already contains the public web configuration for Firebase project `babe-212c0`. Keep that web config in the site; it identifies the project and is protected by Firebase Authentication and the database rules below.

1. In Firebase Console, open **Authentication → Sign-in method** and enable **Email/Password**. Under **Authentication → Settings → Authorized domains**, make sure `sasirutharaka.github.io` and `localhost` are listed.
2. In **Realtime Database → Rules**, replace the rules with the contents of [`database.rules.json`](database.rules.json) and publish them. The rules allow only the two linked accounts to use the private site data, keep each scheduled wish hidden from its recipient until its unlock time, stop changes after that time, and let both accounts sync shared photo choices.
3. Create the two accounts under **Authentication → Users → Add user**. The site is sign-in only; it has no public account-creation form. Use each account's email address and password to sign in.
4. In **Authentication → Users**, copy the User UID for each account. In **Realtime Database → Data**, add this structure, replacing the two UID placeholders:

   ```json
   {
     "coupleMembers": {
       "SASIRU_UID": {
         "profileName": "Sasiru",
         "partnerName": "Menuri",
         "partnerUid": "MENURI_UID"
       },
       "MENURI_UID": {
         "profileName": "Menuri",
         "partnerName": "Sasiru",
         "partnerUid": "SASIRU_UID"
       }
     },
     "coupleProfiles": {
       "SASIRU_UID": {
         "displayName": "Sasiru",
         "birthday": "",
         "featuredPhotoIds": []
       },
       "MENURI_UID": {
         "displayName": "Menuri",
         "birthday": "",
         "featuredPhotoIds": []
       }
     }
   }
   ```

5. In **Realtime Database → Data**, set each `coupleProfiles/<UID>/birthday` value to that person's birthday in `YYYY-MM-DD` format. The site uses these private profile dates for birthday countdowns and automatically schedules the next birthday message. Anniversary dates follow March 1, 2025. All scheduled messages unlock at 12:00 AM Sri Lanka time. Sign in to write, edit, or delete upcoming messages, add photos, choose up to three featured photos for both home pages, and choose which photos appear in both puzzle games.

## Account management

The website is for the two linked accounts and does not show sign-up or password-reset links. Manage both accounts directly in Firebase Authentication. Upcoming birthday and anniversary wishes are editable until their unlock time. Once they unlock, they remain on the recipient's Birthday or Anniversary page and are read-only.

## Photos and privacy

Uploads are compressed in the browser to a full image and a small gallery thumbnail. They are stored under `memoryImages` and `memories` in Realtime Database. The rules let both linked profiles read them; only the person who uploaded a photo can remove it. Keep the upload size under 12 MB before compression.

The original `1.jpeg`–`8.jpeg` files are still in the repository, but the website no longer embeds them in its pages. If the GitHub repository is public, those original files can still be opened directly from GitHub. Once you have uploaded and checked each photo in the private gallery, remove the original files from the repository if you want them private too.

## Run locally

Install Node.js 20.19+ and run:

```sh
npm install
npm run dev
```

Open the local address Vite prints. Firebase Auth must have `localhost` in its authorized domains. To make a production build, run `npm run build`; the output is in `dist/`.

## Publish with GitHub Pages

The workflow in `.github/workflows/pages.yml` builds and publishes the site whenever you push to `main`. In the GitHub repository, open **Settings → Pages** and set **Build and deployment → Source** to **GitHub Actions**. The site is served at `https://sasirutharaka.github.io/us/`.

