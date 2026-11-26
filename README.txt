TRACKER - put it online and install it on your phone as an app

PUT IT ONLINE (VERCEL)
1. Unzip this file. You get a folder with index.html, sw.js, manifest.webmanifest and three icon pictures.
2. Put these files in your project.
   - If your Vercel project is linked to a GitHub repository: replace the old files in the
     repository with these files and commit. Vercel redeploys by itself.
   - If you deploy with the Vercel command line: put these files in your project folder
     and run:  vercel --prod
3. Open the Deployments page for your project and wait until the newest deployment says Ready.

CHECK IT WORKED
Open your site address followed by /icon-192.png (for example yoursite.vercel.app/icon-192.png).
You should see the green letter T on a dark square. If you still see the old icon, the new files
are not deployed yet.

INSTALL ON YOUR PHONE
iPhone (Safari):  Share button > Add to Home Screen > Add
Android (Chrome): menu (three dots) > Install app

IF THE OLD ICON STILL SHOWS ON YOUR PHONE
Phones keep the old icon of an installed app. First open the app > Settings > Export backup and
save the text somewhere safe. Then remove the installed app, install it again, and use
Import backup if your numbers are missing.

Your numbers are saved on the phone itself. They are not sent anywhere.

UPDATING LATER
If you change index.html, open sw.js and change "tracker-v7" to "tracker-v8" so phones pick up
the new version.
