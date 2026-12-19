# Workouts

An installable, offline workout app: gym (dumbbells + a cardio machine) or no-equipment workouts at 10, 15, 20 or 30 minutes, with illustrated exercises (start and finish positions, animated), a timer with beeps, and logging of reps, weight and notes. Logs are saved on the phone and sent to a Google Sheet when online.

No build step. Plain HTML, CSS and JavaScript. The app holds no personal data: the sheet address and sync key are typed into Settings on the phone and stay there.

## Files
- `index.html`, `styles.css`, `manifest.webmanifest`, `sw.js` (offline cache), `icons/`
- `js/figure.js` draws the illustrations, `js/exercises.js` the exercise library, `js/workouts.js` the workout plans, `js/app.js` the app
- `apps-script/Code.gs` the Google Sheet sync

## Sending workouts to Claude (no setup)
After a workout, tap **Share with Claude** and send it to your chat with Claude. Claude adds the rows to the Workout log sheet. History shows which workouts are not sent yet.

## Automatic Google Sheet sync (optional, one-time, about 5 minutes)
1. Open the "Workout log" sheet in Google Drive (it has Sessions and Sets tabs).
2. Extensions > Apps Script. Delete what is there, paste in `apps-script/Code.gs`, save.
3. Choose the `setup` function and press Run. Google asks you to allow the script to edit your sheet; allow it. A box in the sheet shows your sync key.
4. Deploy > New deployment > type Web app. Execute as: Me. Who has access: Anyone. Deploy, and copy the web app address (ends in /exec).
5. In the app: Settings > paste the address and the key > Test connection.

"Anyone" lets the phone app reach the script without signing in. Only requests with your sync key are accepted.

## Updating
Change files, bump `CACHE` in `sw.js` and `VERSION` in `index.html`, and redeploy. Phones pick up the new version the next time the app is opened online.
