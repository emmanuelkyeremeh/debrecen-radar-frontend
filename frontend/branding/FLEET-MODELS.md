# Fleet reference models

Original procedural geometry, authored in metres, with Y up and front toward -Z.
Representative fleet models, not verified per-vehicle assignments from GTFS-RT.
No external photographs, logos, textures or third-party models are redistributed.

## References consulted
- [DKV CAF Urbos 3](https://dkv.hu/szolgaltatasok-es-vallalati-informaciok/jarmuveink/caf-urbos-3)
- [DKV Solaris Trollino](https://dkv.hu/szolgaltatasok-es-vallalati-informaciok/jarmuveink/ganz-solaris-trollino-12-12d)
- [Conecto manufacturer dimensions](https://www.mercedes-benz-bus.com/int/en/models/conecto/facts-conecto.html)
- [Conecto fleet photographs](https://dehir.hu/debrecen/bovult-a-dkv-flotta-tiz-uj-mercedes-busz-all-uzembe-juliustol-debrecenben/2023/06/30)
- [Trolleybus photograph](https://commons.wikimedia.org/wiki/File:Trolleybus_2_in_Debrecen.jpg)
- [CAF cab photograph](https://commons.wikimedia.org/wiki/File:Nagy%C3%A1llom%C3%A1s_Debrecen_CAF_Urbos_3_villamos_522_(1_Egyetem).jpg)

## Skills researched and applied
- [Three.js Geometry](https://github.com/cloudai-x/threejs-skills/blob/main/skills/threejs-geometry/SKILL.md): compatible attributes, geometry merging, instancing, resource disposal.
- [Three.js Materials](https://github.com/cloudai-x/threejs-skills/blob/main/skills/threejs-materials/SKILL.md): PBR roughness/metalness, coated paint/glazing and environment response.
These skills target a newer Three.js release; implementation uses APIs verified
against the app's installed r180. No global skill install or service required.

## Detail and rendering
- Bus: 12.1 m solo representative, two axles, right-hand three-door layout,
  silver body, yellow DKV belt, profiled front, wheel arches, hubs, cooling grilles.
- Trolleybus: blue/white/yellow livery, Solaris-style wraparound front, roof fairing,
  electrical cabinets, twin collectors and insulators, separate circular headlights.
- Tram: 32.5 m, five sections, two cab ends, six axles under three modules,
  doors on both sides, yellow roof/white waist/blue skirts and a pantograph.
- Coated paint and dark glazing reflect an offline RoomEnvironment; no HDR download.
- Soft procedural contact shading and existing outlines retain map visibility.
- Nine or fewer material batches per template; material-batched instanced drawing.
  Approximate triangle counts: bus 13,814; trolleybus 17,582; tram 33,512.
