# PayBayGo

This is the static PayBayGo marketing site. The first scene shows a silver coupe entering a blue parking bay. Scrolling moves it out, uncovering the PayBayGo mark. The lighting control switches between daylight and headlight illumination.

Our Vision and Our Products both use pinned scroll sequences. Scrolling either way synchronises previews, headings and progress lines. Select any heading, phone tab or footer product link to jump to that point. Arrow keys also change the selected item when a heading has focus. The sequences use native scroll positions and disable wipes, zooms and rotation when reduced motion is enabled. Adjust each track’s travel in the CSS variable `--run`. Open `dist/index.html` in a recent browser or serve the contents of `dist/` from a static web host. No package installation is needed.

## Phone and tablet controls

Scroll through Our Vision, Our Products and How PayBayGo Works in either direction. Tap a heading or swipe sideways over the visual for a direct jump. The selected chapter stays in place when you rotate a phone. The layout uses the small viewport height to avoid jumps as the browser toolbar slides, and reserves space for screen cutouts.

The footer returns the coupe to bay B07. On narrow screens the link directory arranges Explore, Our products, Connect and Policies in two columns. The store badges, contact links, social icons and Back to top link are separate from the directory.

For a quick regression check, open the menu at 320 × 568, choose Our Products, swipe to Pass, rotate and switch to Fleet. Check the enquiry subject without sending a message. Then test the footer product shortcuts, the lighting control, all five film chapters and reduced motion. Verify the three parking photographs appear when WebGL is unavailable.

## Watch demo

Open the hero’s **Watch demo** button or link directly to `/#demo`. The 28-second, 24 fps film follows the silver car through arrival, vehicle recognition, the turn into bay B07, an example wallet deduction, and exit. It starts muted. Reduced-motion visitors can press Play to begin. The movie loads when the dialog opens.

Scroll or swipe up and down to scrub in either direction. Drag horizontally on the video or use the timeline to jump. Left and Right step one frame at a time. Home and End jump to the first and last frame. Page Up and Page Down switch chapters. K toggles playback, M toggles sound and F expands the picture. Escape returns to the page from the normal dialog.

The video shows a fictional one-hour parking fee of ₹40 deducted from a ₹500 wallet. These figures illustrate how the wallet works. They do not set a tariff. The soundtrack is original, with synthesised engine, entry and payment sounds.

## Vercel

Import the repository from its root. The included `vercel.json` serves only `dist/`. The site is prebuilt, so it needs no package install, external API keys or rendering step. Keep `dist/assets/journey.mp4` in the repository so the player can seek directly to each chapter.

## Local preview

From the project folder, run `python -m http.server 8000 --bind 127.0.0.1 --directory dist`, then open [the local page](http://127.0.0.1:8000/). Use Ctrl+C to stop the server.

To create a single offline file, use Node.js 20 or later and run `node tools/portable.mjs PayBayGo.html`. Choose a fresh output name for each export. The exported page embeds the artwork, demo video, scripts, fonts and licence texts. App stores, policies, social profiles, the original online form and contact links use their normal network or app connections.

## Editing the site

- `dist/index.html` contains navigation, copy, store links, the product gallery, partner content and the native dialogs.
- `dist/style.css` contains the desktop and mobile layouts and reduced-motion styles.
- `dist/main.js` controls the lighting switch and car motion, walkthrough, navigation, product selector, scroll sequence and email drafts.
- `dist/city.js` builds the WebGL city and emblem. The city switches to static parking scenes when WebGL 2 is unavailable. The route is illustrative.
- `dist/three.js` is a locally bundled subset of Three.js r170. Third-party notices are in `dist/assets/three-LICENSE.txt` and `dist/assets/Geist-OFL.txt`.
- `originals/` preserves the reference logo and store badges. Web assets include the blue brand adapted to dark backgrounds, locally optimised badges, the original website’s Smart, Seamless, Secure, About, Fleet and Valet images, and generated coupe, pavement, automotive and architectural artwork.

## Content guide

| Section | Content |
| --- | --- |
| Home | Interactive parking bay, vehicle recognition demo, automatic entry and exit, fees, downloads, sales and partner links |
| Our Vision | Parking infrastructure, payments, expense management, fleet plans and three operating principles |
| Our Products | Park and Pass, upcoming Fleet and Valet, subscriptions, monitoring, reservations and automatic fees |
| How PayBayGo Works | Registration by OTP, account and vehicle verification, plan selection, booking, directions and the ₹500 wallet example |
| About | Company, team, Bangalore and Chennai, followed by onboarding, commissions, settlements, listings and operations |
| Contact Us | Phone, WhatsApp, both mailboxes, office address and the five enquiry fields |
| Footer | App downloads, section links, four product selectors, policies, social links and ownership |

## Connections

The five fields prepare an email on the visitor’s device. The visitor reviews and sends it in their email app. The local site has no enquiry database. General enquiries use the support mailbox. API, partnership, Fleet and Valet enquiries use partner onboarding. The visible addresses in `#contact` also supply those recipients. The phone and WhatsApp numbers are different. The page offers a separate [online form on the original site](https://www.paybaygo.com/#contact).

The official site hosts the [privacy policy](https://www.paybaygo.com/privacy-policy), [terms and conditions](https://www.paybaygo.com/terms-and-conditions), [payment policy](https://www.paybaygo.com/payment-policy) and [parking space cancellation policy](https://www.paybaygo.com/parking-space-cancellation-policy). Preserve those routes and connect the original form service before replacing the website at www.paybaygo.com. Replace the online form link at that point to avoid a loop.

The payment, phone screen and vehicle-recognition visuals are demonstrations. Actual bookings and payments take place in PayBayGo. The content draws on [PayBayGo](https://www.paybaygo.com/), its [About page](https://www.paybaygo.com/about), [Google Play listing](https://play.google.com/store/apps/details?id=com.rimsolutions.paybaygo) and [Indian App Store listing](https://apps.apple.com/in/app/paybaygo-smart-parking/id6786230171).

## Editing the film

The site uses the finished `dist/assets/journey.mp4` and opening poster. The optional offline renderer in `tools/film/` rebuilds both from the site's silver coupe artwork, asphalt, type and brand SVGs. It runs independently of hosting.

- `render.cpp` contains the car surface, tyres, travel path, plate recognition, gates, garage lighting, floor reflections and six camera shots. Timings are in seconds.
- `composite.py` draws the recognition and wallet graphics, handles the final logo and encodes 672 frames. `sound.py` synthesises the music, engine, barriers and confirmation tones.
- The renderer targets Linux with GCC, OpenMP and the Embree 4 runtime (`libembree4.so.4`). It also uses Inkscape, FFmpeg with libx264, Python 3 with NumPy, SciPy, Pillow, fontTools and Brotli, plus Noto Sans Regular for ₹. The optional `FONT_PYTHON` environment variable selects a separate interpreter for fontTools.
- From this checkout, run `bash tools/film/render.sh --proof` to check ten camera frames, or `bash tools/film/render.sh` for both encodes. Allow about 2 GB of temporary disk space. The script prints the output directory. Check the film before copying its web files into `dist/assets/`. If the length changes, also update the timeline, cues and chapter starts in the player.
