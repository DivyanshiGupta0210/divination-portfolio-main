<<<<<<< HEAD
# Portfolio garden
Open index.html in a desktop browser. HTML, CSS, JavaScript and Three.js (bundled in js/vendor); no build step.
Drag to look around (60 degrees each way), click a flower to open its section.

- Text, links, image slots: js/config.js
- Flower shapes and colours: js/flora.js (drawn in code, no photos); positions and heights: HEROES in js/scene.js
- Colours and fonts: css/style.css
- Resume: save as assets/resume.pdf and set hasResume:true
- Fonts: Space Grotesk and JetBrains Mono, bundled in assets/fonts (licences included)
- Breeze: `bend` in the plant shader, js/scene.js

## Rendering (js/fx.js)
Terrain noise + droplet erosion, lighting (PBR, sky/ground bounce, subsurface), soft shadows, haze and mist,
particles, and the final passes (ambient occlusion, light shafts, bloom, colour grade).
If frames are slow the page drops effects by itself. Force it by adding ?q=low or ?q=high to the address.
=======
# divination-portfolio-main
portfolio
>>>>>>> a4089da2e2a6027ac605d05b37485f7c311bd629
