# Birthday Journey Website

A fully responsive, five-page interactive birthday experience made with plain HTML, CSS, and JavaScript.

## Open it

Open `index.html` directly, or run a local server from this folder:

```powershell
python -m http.server 4173
```

Then visit `http://localhost:4173`.

## Replace the placeholders

- **Favorite song:** create an `assets` folder and add `favorite-song.mp3`. The built-in gentle synthetic melody is used as a fallback.
- **Couple photo:** replace the contents of `.photo-placeholder` in `index.html` with an `<img>` element.
- **Birthday date:** edit `birthdayMonth` and `birthdayDay` in `getNextBirthday()` inside `script.js`. Months are zero-based (`0` = January, `11` = December).
- **Names/text:** all messages are directly editable in `index.html`.
- **Preview a later page while editing:** add `?page=cake`, `?page=letter`, `?page=balloons`, or `?page=song` to the local URL.

## Notes

- Browsers block autoplay until the visitor interacts with the page. The music button starts the soft generated ambience.
- Microphone access is requested only after pressing “Blow the candles.” A no-permission fallback button is always available.
- Keyboard users can press Enter or Space on the lighter and knife to complete those drag interactions.
