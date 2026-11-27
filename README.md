# Sasiru + Menuri

A private, phone-first site for two linked accounts. Each person has their own profile, birthday countdown, and featured photos. Each person writes the birthday messages shown in their partner's profile. Shared photos are resized on the device and stored in Firebase Realtime Database; this version does not use Firebase Storage or Neon.

## Connect the existing Firebase project

The site already contains the public web configuration for Firebase project `babe-212c0`. Keep that web config in the site; it identifies the project and is protected by Firebase Authentication and the database rules below.

1. In Firebase Console, open **Authentication → Sign-in method** and enable **Email/Password**. Under **Authentication → Settings → Authorized domains**, make sure `sasirutharaka.github.io` and `localhost` are listed.
2. In **Realtime Database → Rules**, replace the rules with the contents of [`database.rules.json`](database.rules.json) and publish them. The rules allow only the two linked accounts to use the private site data; each person can edit their own profile and birthday messages for their partner.
3. Create the two accounts under **Authentication → Users → Add user**, or choose **New here? Create your account** on the site. Use an email address each person can open: Firebase uses that email as the sign-in username and sends password resets there. The site accepts passwords of six characters or more; use unique passwords rather than the profile names.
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
         "bio": "",
         "featuredPhotoIds": []
       },
       "MENURI_UID": {
         "displayName": "Menuri",
         "birthday": "",
         "bio": "",
         "featuredPhotoIds": []
       }
     }
   }
   ```

5. Sign in with each account. In **Profile**, each person can set their own birthday and details, write or update a birthday message for the other person, add photos, and choose up to three favorites for their own home page.

## Password recovery

On the sign-in page, enter the account email and choose **Forgot password?** Firebase sends its password reset email. Open the email link, follow Firebase's password reset page, then return to the site and sign in with the new password. Edit the reset email text under **Authentication → Templates → Password reset** if you want to customize the message.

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

