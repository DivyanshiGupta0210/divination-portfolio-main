# Divyanshi Gupta · Flower garden portfolio

Open `index.html` in a browser. No build step is needed.

## Quick edits (all in `js/config.js`)

| To change | Where to put the file | What to edit |
|---|---|---|
| Photos | `assets/images/` | Step 1, `PHOTOS` |
| Project, email and social links | nothing to add | Step 2, `LINKS`, `EMAIL`, `LINKEDIN`, `GITHUB`, `BRANDING` |
| Resume | `assets/resume.pdf` | Step 3, set `show: true` |
| Page text | nothing to add | Step 4 |

**Photo example:** save `assets/images/forever-1.jpg`, then write
`foreverDrawer: ['forever-1.jpg'],`

**Live link example:**
`foreverDrawer: [['Live', 'https://your-site.vercel.app/'], ['GitHub', GH + 'forever-drawer']],`

**Tab icon:** `assets/images/icon.png`

## Rendering (js/fx.js)
Terrain noise + droplet erosion, lighting (PBR, sky/ground bounce, subsurface), soft shadows, haze and mist,
particles, and the final passes (ambient occlusion, light shafts, bloom, colour grade).
If frames are slow the page drops effects by itself. Force it by adding ?q=low or ?q=high to the address.