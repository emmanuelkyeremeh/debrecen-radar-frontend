import json, math
from pathlib import Path
root=Path(__file__).resolve().parent
f=json.loads((root/'hungary.geojson').read_text())
h=next(f for f in f['features'] if f['properties'].get('ADM0_A3')=='HUN')
ring=h['geometry']['coordinates'][0]
lat0=47.2; factor=math.cos(math.radians(lat0)); pts=[(lon*factor,-lat) for lon,lat in ring]
minx=min(x for x,y in pts);maxx=max(x for x,y in pts);miny=min(y for x,y in pts);maxy=max(y for x,y in pts)
scale=min(99/(maxx-minx),67/(maxy-miny)); cx=(minx+maxx)/2;cy=(miny+maxy)/2
project=lambda lon,lat:(64+(lon*factor-cx)*scale,65+(-lat-cy)*scale)
coords=[project(lon,lat) for lon,lat in ring]
path='M'+'L'.join(f'{x:.2f},{y:.2f}' for x,y in coords)+'Z'
dx,dy=project(21.62444,47.53167)
spokes=''.join(f'<path d="M64 64L{64+55*math.cos(a):.2f} {64+55*math.sin(a):.2f}"/>' for a in [i*math.pi/6 for i in range(12)])
svg=f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" role="img" aria-labelledby="title desc">
<title id="title">Debrecen Radar</title><desc id="desc">Dartboard with a geographically projected outline of Hungary and a target at Debrecen, 47.53167 north, 21.62444 east.</desc>
<metadata>Hungary outline: Natural Earth 1:50m admin 0 countries, public domain. North-up local equirectangular projection at 47.2 degrees latitude. Coordinates and target share the same projection. Debrecen city-centre coordinate: 47.53167 N, 21.62444 E.</metadata>
<circle cx="64" cy="64" r="60" fill="#29477e"/>
<circle cx="64" cy="64" r="55" fill="none" stroke="#d5e0f5" stroke-width="1.2" opacity=".8"/>
<g fill="none" stroke="#d5e0f5" stroke-width=".9" opacity=".16">{spokes}<circle cx="64" cy="64" r="39"/><circle cx="64" cy="64" r="23"/></g>
<path d="{path}" fill="#f5f8ff" stroke="#fff" stroke-width="1.1" stroke-linejoin="round"/>
<circle cx="{dx:.2f}" cy="{dy:.2f}" r="7" fill="#29477e"/>
<circle cx="{dx:.2f}" cy="{dy:.2f}" r="5.1" fill="#d44655" stroke="#fff" stroke-width="1.5"/>
<circle cx="{dx:.2f}" cy="{dy:.2f}" r="1.8" fill="#fff"/>
<path d="M{dx+1:.2f} {dy-1:.2f}L{dx+17:.2f} {dy-20:.2f}" fill="none" stroke="#fff" stroke-width="2.3" stroke-linecap="round"/>
<path d="M{dx+12:.2f} {dy-15:.2f}L{dx+12:.2f} {dy-23:.2f}L{dx+17:.2f} {dy-20:.2f}L{dx+22:.2f} {dy-18:.2f}L{dx+15:.2f} {dy-13:.2f}Z" fill="#d44655" stroke="#fff" stroke-width="1" stroke-linejoin="round"/>
</svg>'''
(root/'../public/brand/debrecen-radar.svg').write_text(svg)
(root/'projection.json').write_text(json.dumps({'projection':'local equirectangular','standardParallel':lat0,'debrecen':{'longitude':21.62444,'latitude':47.53167,'svgX':dx,'svgY':dy},'source':'https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_50m_admin_0_countries.geojson','borderVertices':len(ring)},indent=2))
print({'debrecenTarget':(dx,dy),'boundaryVertices':len(ring)})
