export const ROOM_PRESETS = [
  {
    name: 'Warm Vocal Studio',
    rt60Low: 0.42, rt60Mid: 0.34, rt60High: 0.22,
    predelayMs: 4, density: 0.9, erGain: 0.32,
    tapsMs: [4.5, 8.2, 13.0, 19.5, 27.0],
    dims: { l: 3.6, w: 3.0, h: 2.5 },
    spaceType: 'indoor', geometry: 'room',
    provenance: 'Treated Tracking Room · Dry 0.34s Decay · Controlled Low-End',
    seed: 101
  },
  {
    name: 'Living Room',
    rt60Low: 0.65, rt60Mid: 0.52, rt60High: 0.34,
    predelayMs: 7, density: 0.8, erGain: 0.44,
    tapsMs: [7.5, 12.8, 19.0, 28.5, 39.0, 52.0],
    dims: { l: 5.2, w: 4.2, h: 2.7 },
    spaceType: 'indoor', geometry: 'room',
    provenance: 'Furnished Domestic Room · Warm 0.52s Natural Early Reflections',
    seed: 151
  },
  {
    name: 'Tiled Bathroom',
    rt60Low: 0.85, rt60Mid: 1.05, rt60High: 0.95,
    predelayMs: 3, density: 0.95, erGain: 0.62,
    tapsMs: [3.2, 6.1, 9.4, 12.8, 16.5, 21.0, 26.5],
    dims: { l: 2.6, w: 2.1, h: 2.5 },
    spaceType: 'indoor', geometry: 'room',
    provenance: 'Ceramic Tile Enclosure · Bright Flutter & Slapback',
    seed: 211
  },
  {
    name: 'Jazz Club',
    rt60Low: 1.15, rt60Mid: 0.92, rt60High: 0.56,
    predelayMs: 12, density: 0.88, erGain: 0.46,
    tapsMs: [12.0, 18.5, 26.0, 35.0, 47.0, 61.0],
    dims: { l: 11.0, w: 8.0, h: 3.6 },
    spaceType: 'indoor', geometry: 'room',
    provenance: 'Intimate Timber & Brick Room · Warm Midrange Bloom',
    seed: 263
  },
  {
    name: 'Concrete Stairwell',
    rt60Low: 1.45, rt60Mid: 1.65, rt60High: 1.18,
    predelayMs: 9, density: 0.78, erGain: 0.58,
    tapsMs: [8.0, 15.5, 23.0, 31.0, 42.0, 55.0, 72.0],
    dims: { l: 4.5, w: 3.2, h: 11.0 },
    spaceType: 'indoor', geometry: 'room',
    provenance: 'Vertical Poured Concrete Shaft · Metallic Flutter & Height Modes',
    seed: 307
  },
  {
    name: 'Carnegie Hall',
    rt60Low: 2.05, rt60Mid: 1.85, rt60High: 1.22,
    predelayMs: 24, density: 0.95, erGain: 0.44,
    tapsMs: [21.0, 33.0, 47.0, 64.0, 82.0, 105.0],
    dims: { l: 29.0, w: 21.0, h: 23.0 },
    spaceType: 'indoor', geometry: 'room',
    provenance: 'Classic Timber & Plaster Hall · Published 1.85s Symphonic Decay',
    seed: 409
  },
  {
    name: 'Gothic Cathedral',
    rt60Low: 4.40, rt60Mid: 3.60, rt60High: 1.55,
    predelayMs: 42, density: 0.98, erGain: 0.45,
    tapsMs: [38.0, 56.0, 78.0, 102.0, 134.0, 168.0],
    dims: { l: 36.0, w: 18.0, h: 24.0 },
    spaceType: 'indoor', geometry: 'dome',
    provenance: 'Vaulted Limestone Nave · Soaring 3.6s Chanting Reverb',
    seed: 521
  },
  {
    name: 'Hagia Sophia (Istanbul)',
    rt60Low: 5.80, rt60Mid: 4.90, rt60High: 2.10,
    predelayMs: 52, density: 0.99, erGain: 0.44,
    tapsMs: [48.0, 74.0, 112.0, 162.0, 224.0, 310.0],
    dims: { l: 75.0, w: 70.0, h: 55.0 },
    spaceType: 'indoor', geometry: 'dome',
    provenance: 'CAHRISMA / Icons of Sound Study · Coupled Monumental Dome',
    seed: 587
  },
  {
    name: 'Taj Mahal (Marble Dome)',
    rt60Low: 4.40, rt60Mid: 5.10, rt60High: 3.90,
    predelayMs: 19, density: 0.98, erGain: 0.66,
    tapsMs: [18.0, 31.0, 44.0, 59.0, 78.0, 96.0],
    resonantModes: [
      { f: 165, amp: 0.018, rt: 3.4 },
      { f: 330, amp: 0.012, rt: 2.8 }
    ],
    dims: { l: 17.7, w: 17.7, h: 24.4 },
    spaceType: 'indoor', geometry: 'dome',
    provenance: 'Polished White Marble Octagon · High-Frequency Shimmer Tail',
    seed: 613
  },
  {
    name: "King's Chamber (Great Pyramid)",
    rt60Low: 4.10, rt60Mid: 2.85, rt60High: 1.05,
    predelayMs: 11, density: 0.96, erGain: 0.56,
    tapsMs: [15.1, 16.9, 22.4, 30.4, 38.2, 46.5, 60.8],
    resonantModes: [
      { f: 117, amp: 0.028, rt: 3.6 },
      { f: 121, amp: 0.022, rt: 3.3 },
      { f: 234, amp: 0.014, rt: 2.4 },
      { f: 438, amp: 0.008, rt: 1.7 }
    ],
    dims: { l: 10.45, w: 5.20, h: 5.80 },
    spaceType: 'indoor', geometry: 'room',
    provenance: 'Red Aswan Granite Chamber · Famous 117/121 Hz Acoustic Modes',
    seed: 777
  },
  {
    name: 'Stonehenge (2200 BC)',
    rt60Low: 0.38, rt60Mid: 0.64, rt60High: 0.68,
    predelayMs: 22, density: 0.62, erGain: 0.62,
    tapsMs: [24.0, 48.0, 76.0, 108.0, 145.0],
    dims: { l: 30.0, w: 30.0, h: 5.0 },
    spaceType: 'outdoor', geometry: 'monolith',
    provenance: 'Univ. of Salford 1:12 Study (Trevor Cox) · Mid RT60 0.64s · +4.3dB Vocal Ring',
    seed: 709
  },
  {
    name: 'Grand Canyon (Rim)',
    rt60Low: 1.80, rt60Mid: 1.35, rt60High: 0.45,
    predelayMs: 185, density: 0.26, erGain: 0.85,
    tapsMs: [190.0, 440.0, 790.0, 1210.0, 1740.0],
    dims: { l: 80.0, w: 60.0, h: 50.0 },
    spaceType: 'outdoor', geometry: 'canyon',
    provenance: 'Open-Air Limestone & Sandstone Cliffs · Discrete Specular Canyon Echoes',
    seed: 641
  },
  {
    name: 'Abbey Road Studio Two',
    rt60Low: 1.35, rt60Mid: 1.15, rt60High: 0.82,
    predelayMs: 10, density: 0.92, erGain: 0.48,
    tapsMs: [9.5, 16.0, 24.5, 35.0, 48.0, 63.0],
    dims: { l: 18.3, w: 11.7, h: 8.5 },
    spaceType: 'indoor', geometry: 'room',
    provenance: 'Parquet Floor & Acoustic Parquetry · Classic 1.15s Live Room',
    seed: 811
  },
  {
    name: 'Sydney Opera House',
    rt60Low: 2.35, rt60Mid: 2.15, rt60High: 1.35,
    predelayMs: 26, density: 0.96, erGain: 0.46,
    tapsMs: [24.0, 38.0, 54.0, 72.0, 96.0],
    dims: { l: 38.0, w: 26.0, h: 25.0 },
    spaceType: 'indoor', geometry: 'dome',
    provenance: 'Brush Box & Birch Timber Concert Hall · Warm 2.15s Decay',
    seed: 823
  },
  {
    name: "St. Paul's Whispering Gallery",
    rt60Low: 4.80, rt60Mid: 4.20, rt60High: 2.40,
    predelayMs: 16, density: 0.97, erGain: 0.64,
    tapsMs: [14.0, 28.0, 42.0, 58.0, 76.0, 102.0],
    dims: { l: 34.0, w: 34.0, h: 65.0 },
    spaceType: 'indoor', geometry: 'dome',
    provenance: 'Circular Rotunda Wall Creeps · Focused High-Mid Wall Reflections',
    seed: 839
  },
  {
    name: 'Pantheon (Rome)',
    rt60Low: 5.20, rt60Mid: 4.40, rt60High: 2.20,
    predelayMs: 34, density: 0.98, erGain: 0.52,
    tapsMs: [31.0, 52.0, 78.0, 112.0, 152.0],
    dims: { l: 43.3, w: 43.3, h: 43.3 },
    spaceType: 'indoor', geometry: 'dome',
    provenance: 'Coffered Concrete Rotunda · 43m Spherical Dome Bloom',
    seed: 853
  },
  {
    name: 'Roman Colosseum',
    rt60Low: 1.55, rt60Mid: 1.25, rt60High: 0.72,
    predelayMs: 44, density: 0.68, erGain: 0.70,
    tapsMs: [45.0, 92.0, 148.0, 215.0],
    dims: { l: 79.0, w: 48.0, h: 45.0 },
    spaceType: 'outdoor', geometry: 'monolith',
    provenance: 'Open-Roof Travertine Oval Tiers · Crisp Arena Slapback',
    seed: 863
  },
  {
    name: 'Red Rocks Amphitheatre',
    rt60Low: 1.45, rt60Mid: 1.12, rt60High: 0.55,
    predelayMs: 68, density: 0.44, erGain: 0.78,
    tapsMs: [66.0, 134.0, 228.0, 340.0],
    dims: { l: 70.0, w: 50.0, h: 35.0 },
    spaceType: 'outdoor', geometry: 'canyon',
    provenance: 'Sandstone Monolith Walls · Natural Rock Stage Slapback',
    seed: 877
  },
  {
    name: 'Underground Parking Garage',
    rt60Low: 2.95, rt60Mid: 2.65, rt60High: 1.85,
    predelayMs: 14, density: 0.91, erGain: 0.68,
    tapsMs: [11.0, 21.0, 34.0, 49.0, 68.0, 92.0],
    dims: { l: 42.0, w: 28.0, h: 2.9 },
    spaceType: 'indoor', geometry: 'room',
    provenance: 'Low Reinforced Concrete Slab · Heavy Slap & Long Low-Mid Hang',
    seed: 887
  },
  {
    name: 'Subway Tunnel',
    rt60Low: 2.40, rt60Mid: 2.10, rt60High: 1.65,
    predelayMs: 9, density: 0.89, erGain: 0.66,
    tapsMs: [8.0, 16.5, 29.0, 46.0, 72.0, 108.0],
    dims: { l: 60.0, w: 4.5, h: 4.2 },
    spaceType: 'indoor', geometry: 'room',
    provenance: 'Curved Tile Bore · Narrow Tube Flutter & Boomy Axial Modes',
    seed: 907
  },
  {
    name: 'Empty Gymnasium',
    rt60Low: 2.85, rt60Mid: 2.45, rt60High: 1.40,
    predelayMs: 18, density: 0.93, erGain: 0.56,
    tapsMs: [17.0, 31.0, 48.0, 68.0, 92.0],
    dims: { l: 30.0, w: 18.0, h: 9.0 },
    spaceType: 'indoor', geometry: 'room',
    provenance: 'Maple Floor & Cinderblock Hall · High-Density Mid Bloom',
    seed: 919
  },
  {
    name: 'Wooden Barn',
    rt60Low: 0.98, rt60Mid: 0.84, rt60High: 0.42,
    predelayMs: 11, density: 0.82, erGain: 0.52,
    tapsMs: [11.0, 19.5, 31.0, 45.0, 62.0],
    dims: { l: 16.0, w: 10.0, h: 7.5 },
    spaceType: 'indoor', geometry: 'room',
    provenance: 'Rough-Sawn Timber Loft · Warm Absorptive Early Reflections',
    seed: 929
  },
  {
    name: 'Pine Forest Clearing',
    rt60Low: 0.52, rt60Mid: 0.42, rt60High: 0.24,
    predelayMs: 36, density: 0.35, erGain: 0.34,
    tapsMs: [35.0, 74.0, 128.0, 195.0],
    dims: { l: 35.0, w: 35.0, h: 20.0 },
    spaceType: 'outdoor', geometry: 'monolith',
    provenance: 'Soft Needle Floor & Trunk Scatter · Dark Natural Woodland Tail',
    seed: 941
  },
  {
    name: 'Alpine Valley',
    rt60Low: 2.30, rt60Mid: 1.75, rt60High: 0.58,
    predelayMs: 240, density: 0.28, erGain: 0.88,
    tapsMs: [240.0, 520.0, 910.0, 1380.0],
    dims: { l: 80.0, w: 65.0, h: 55.0 },
    spaceType: 'outdoor', geometry: 'canyon',
    provenance: 'High-Altitude Granite Ridges · Distinct Half-Second Alpine Repeats',
    seed: 953
  },
  {
    name: 'Vocal Isolation Booth',
    rt60Low: 0.26, rt60Mid: 0.18, rt60High: 0.12,
    predelayMs: 2, density: 0.85, erGain: 0.20,
    tapsMs: [2.2, 4.5, 7.8],
    dims: { l: 2.0, w: 1.6, h: 2.3 },
    spaceType: 'indoor', geometry: 'room',
    provenance: 'Heavy Acoustic Foam Enclosure · Ultra-Dry Intimate Broadcast',
    seed: 967
  },
  {
    name: 'Car Cabin',
    rt60Low: 0.32, rt60Mid: 0.22, rt60High: 0.16,
    predelayMs: 2, density: 0.94, erGain: 0.50,
    tapsMs: [1.8, 3.4, 5.2, 7.4, 10.5],
    dims: { l: 2.4, w: 1.5, h: 1.2 },
    spaceType: 'indoor', geometry: 'room',
    provenance: 'Glass & Upholstery Compact Interior · Tight Slap & Chest Mode',
    seed: 977
  },
  // ── Expanded World, Ancient & Natural Acoustic Atlas (26 → 52) ──
  {
    name: 'Göbekli Tepe (Enclosure D)',
    rt60Low: 1.15, rt60Mid: 0.94, rt60High: 0.62,
    predelayMs: 14, density: 0.68, erGain: 0.64,
    tapsMs: [14.5, 29.0, 48.0, 74.0, 108.0],
    resonantModes: [{ f: 142, amp: 0.012, rt: 1.4 }],
    dims: { l: 20.0, w: 20.0, h: 5.5 },
    spaceType: 'outdoor', geometry: 'circle',
    provenance: '11,500-Year-Old Carved Limestone T-Pillars · Focused Ring Reflections',
    seed: 1009
  },
  {
    name: 'Petra Siq (Sandstone Gorge)',
    rt60Low: 3.10, rt60Mid: 2.55, rt60High: 1.45,
    predelayMs: 28, density: 0.72, erGain: 0.78,
    tapsMs: [26.0, 62.0, 118.0, 195.0, 310.0, 460.0],
    dims: { l: 80.0, w: 4.0, h: 65.0 },
    spaceType: 'outdoor', geometry: 'canyon',
    provenance: 'Towering Rose Sandstone Slot Canyon · Flutter & Deep Corridor Bloom',
    seed: 1021
  },
  {
    name: 'Inchindown Oil Tanks',
    rt60Low: 14.50, rt60Mid: 11.80, rt60High: 6.20,
    predelayMs: 65, density: 0.99, erGain: 0.58,
    tapsMs: [45.0, 92.0, 165.0, 280.0, 440.0, 690.0],
    dims: { l: 80.0, w: 9.0, h: 13.5 },
    spaceType: 'indoor', geometry: 'vault',
    provenance: 'Subterranean Concrete Cistern · World-Record Monumental Decay',
    seed: 1031
  },
  {
    name: 'Hal Saflieni Hypogeum',
    rt60Low: 3.40, rt60Mid: 2.20, rt60High: 0.92,
    predelayMs: 9, density: 0.94, erGain: 0.62,
    tapsMs: [8.5, 16.0, 26.5, 41.0, 62.0],
    resonantModes: [
      { f: 110, amp: 0.032, rt: 3.1 },
      { f: 220, amp: 0.015, rt: 2.2 }
    ],
    dims: { l: 9.5, w: 6.2, h: 4.1 },
    spaceType: 'indoor', geometry: 'cave',
    provenance: 'Neolithic Carved Limestone Oracle Chamber · Strong 110 Hz Resonance',
    seed: 1049
  },
  {
    name: 'Newgrange Passage Tomb',
    rt60Low: 1.95, rt60Mid: 1.38, rt60High: 0.65,
    predelayMs: 7, density: 0.90, erGain: 0.56,
    tapsMs: [6.8, 13.5, 22.0, 34.0, 52.0],
    resonantModes: [{ f: 106, amp: 0.025, rt: 2.1 }],
    dims: { l: 19.0, w: 2.2, h: 6.0 },
    spaceType: 'indoor', geometry: 'cave',
    provenance: 'Corbelled Megalithic Stone Chamber · Intimate Low-Frequency Hum',
    seed: 1061
  },
  {
    name: 'Chichén Itzá (El Castillo)',
    rt60Low: 1.25, rt60Mid: 0.98, rt60High: 0.88,
    predelayMs: 52, density: 0.42, erGain: 0.82,
    tapsMs: [52.0, 58.0, 66.0, 76.0, 89.0, 108.0],
    dims: { l: 55.0, w: 55.0, h: 30.0 },
    spaceType: 'outdoor', geometry: 'monolith',
    provenance: 'Stepped Limestone Staircase · Famous Chirped Quetzal-Bird Reflection',
    seed: 1069
  },
  {
    name: 'Fingal’s Cave (Hebrides)',
    rt60Low: 4.20, rt60Mid: 3.10, rt60High: 1.65,
    predelayMs: 26, density: 0.92, erGain: 0.68,
    tapsMs: [24.0, 48.0, 82.0, 134.0, 210.0],
    dims: { l: 69.0, w: 12.0, h: 22.0 },
    spaceType: 'indoor', geometry: 'cave',
    provenance: 'Hexagonal Basalt Sea Cavern · Cathedral-Like Tidal Stone Vault',
    seed: 1087
  },
  {
    name: 'Mammoth Cave (Gothic Ave)',
    rt60Low: 3.60, rt60Mid: 2.60, rt60High: 1.05,
    predelayMs: 22, density: 0.93, erGain: 0.54,
    tapsMs: [19.0, 38.0, 64.0, 98.0, 148.0],
    dims: { l: 48.0, w: 16.0, h: 12.0 },
    spaceType: 'indoor', geometry: 'cave',
    provenance: 'Damp Limestone Subterranean Hall · Smooth Dark Diffusion',
    seed: 1093
  },
  {
    name: 'Lascaux Cave (Hall of Bulls)',
    rt60Low: 2.35, rt60Mid: 1.72, rt60High: 0.88,
    predelayMs: 12, density: 0.91, erGain: 0.58,
    tapsMs: [11.5, 22.0, 36.0, 56.0, 84.0],
    dims: { l: 17.0, w: 6.5, h: 5.5 },
    spaceType: 'indoor', geometry: 'cave',
    provenance: 'Curved Paleolithic Limestone Gallery · Warm Vocal Focus',
    seed: 1103
  },
  {
    name: 'Salt Cathedral (Zipaquirá)',
    rt60Low: 5.60, rt60Mid: 4.40, rt60High: 2.15,
    predelayMs: 38, density: 0.97, erGain: 0.50,
    tapsMs: [34.0, 58.0, 92.0, 138.0, 198.0],
    dims: { l: 75.0, w: 22.0, h: 18.0 },
    spaceType: 'indoor', geometry: 'cave',
    provenance: 'Excavated Halite Rock Mine Nave · Deep Earthy Envelopment',
    seed: 1117
  },
  {
    name: 'Derinkuyu Underground City',
    rt60Low: 1.80, rt60Mid: 1.35, rt60High: 0.72,
    predelayMs: 8, density: 0.88, erGain: 0.56,
    tapsMs: [7.5, 15.0, 26.0, 42.0, 68.0],
    dims: { l: 18.0, w: 5.0, h: 3.4 },
    spaceType: 'indoor', geometry: 'cave',
    provenance: 'Carved Volcanic Tuff Tunnels · Dry-Stone Intimate Passage',
    seed: 1129
  },
  {
    name: 'Notre-Dame de Paris',
    rt60Low: 6.40, rt60Mid: 5.10, rt60High: 2.35,
    predelayMs: 46, density: 0.99, erGain: 0.46,
    tapsMs: [42.0, 68.0, 102.0, 148.0, 210.0],
    dims: { l: 80.0, w: 32.0, h: 33.0 },
    spaceType: 'indoor', geometry: 'vault',
    provenance: 'High Ribbed Limestone Vaults · Radiant Choral Bloom',
    seed: 1151
  },
  {
    name: 'Westminster Abbey (Nave)',
    rt60Low: 5.40, rt60Mid: 4.50, rt60High: 2.05,
    predelayMs: 40, density: 0.98, erGain: 0.48,
    tapsMs: [36.0, 60.0, 94.0, 138.0, 192.0],
    dims: { l: 72.0, w: 22.0, h: 31.0 },
    spaceType: 'indoor', geometry: 'vault',
    provenance: 'English Gothic Stone & Oak Choir · Majestic 4.5s Organ Tail',
    seed: 1163
  },
  {
    name: 'Sistine Chapel (Vatican)',
    rt60Low: 4.85, rt60Mid: 3.95, rt60High: 1.95,
    predelayMs: 28, density: 0.97, erGain: 0.54,
    tapsMs: [24.0, 44.0, 69.0, 102.0, 144.0],
    dims: { l: 40.9, w: 13.4, h: 20.7 },
    spaceType: 'indoor', geometry: 'vault',
    provenance: 'Frescoed Plaster Barrel Vault · Luminous Renaissance Choral Decay',
    seed: 1171
  },
  {
    name: 'Concertgebouw (Amsterdam)',
    rt60Low: 2.25, rt60Mid: 2.05, rt60High: 1.38,
    predelayMs: 24, density: 0.97, erGain: 0.46,
    tapsMs: [22.0, 35.0, 50.0, 68.0, 92.0],
    dims: { l: 44.0, w: 27.8, h: 17.0 },
    spaceType: 'indoor', geometry: 'hall',
    provenance: 'Classic Shoebox Plaster Hall · Lush Blended Orchestra Warmth',
    seed: 1187
  },
  {
    name: 'Elbphilharmonie (Hamburg)',
    rt60Low: 2.15, rt60Mid: 2.02, rt60High: 1.48,
    predelayMs: 20, density: 0.98, erGain: 0.44,
    tapsMs: [18.0, 29.0, 43.0, 61.0, 84.0],
    dims: { l: 50.0, w: 38.0, h: 25.0 },
    spaceType: 'indoor', geometry: 'hall',
    provenance: 'Vineyard Carved-Gypsum "White Skin" · Precise Modern Detail',
    seed: 1193
  },
  {
    name: 'Musikverein (Vienna)',
    rt60Low: 2.30, rt60Mid: 2.04, rt60High: 1.28,
    predelayMs: 22, density: 0.97, erGain: 0.48,
    tapsMs: [21.0, 34.0, 49.0, 67.0, 89.0],
    dims: { l: 48.8, w: 19.1, h: 17.8 },
    spaceType: 'indoor', geometry: 'hall',
    provenance: 'Gilded Timber & Coffered Ceiling · Enveloping Golden Hall',
    seed: 1201
  },
  {
    name: 'Blue Mosque (Istanbul)',
    rt60Low: 5.90, rt60Mid: 4.80, rt60High: 2.25,
    predelayMs: 48, density: 0.98, erGain: 0.46,
    tapsMs: [44.0, 72.0, 110.0, 160.0, 224.0],
    dims: { l: 64.0, w: 64.0, h: 43.0 },
    spaceType: 'indoor', geometry: 'dome',
    provenance: 'Cascading Iznik-Tiled Domes · Serene Monumental Decay',
    seed: 1217
  },
  {
    name: 'Canyon de Chelly',
    rt60Low: 2.40, rt60Mid: 1.85, rt60High: 0.65,
    predelayMs: 145, density: 0.30, erGain: 0.84,
    tapsMs: [145.0, 340.0, 620.0, 990.0, 1460.0],
    dims: { l: 80.0, w: 48.0, h: 55.0 },
    spaceType: 'outdoor', geometry: 'canyon',
    provenance: 'Vertical Navajo Sandstone Walls · Distinct Layered Desert Reflections',
    seed: 1229
  },
  {
    name: 'Meteora Cliff Courtyard',
    rt60Low: 2.05, rt60Mid: 1.55, rt60High: 0.72,
    predelayMs: 92, density: 0.36, erGain: 0.76,
    tapsMs: [92.0, 210.0, 380.0, 610.0],
    dims: { l: 60.0, w: 42.0, h: 50.0 },
    spaceType: 'outdoor', geometry: 'canyon',
    provenance: 'Sandstone Pillar Monastery Terrace · Open-Air Mountain Return',
    seed: 1237
  },
  {
    name: 'Parthenon (Athens)',
    rt60Low: 1.15, rt60Mid: 0.92, rt60High: 0.64,
    predelayMs: 28, density: 0.56, erGain: 0.66,
    tapsMs: [26.0, 54.0, 88.0, 132.0],
    dims: { l: 69.5, w: 30.9, h: 13.7 },
    spaceType: 'outdoor', geometry: 'monolith',
    provenance: 'Open Pentelic Marble Colonnade · Crisp Aegean Stone Slap',
    seed: 1249
  },
  {
    name: 'Alcatraz Cellblock B',
    rt60Low: 2.95, rt60Mid: 2.75, rt60High: 2.05,
    predelayMs: 12, density: 0.92, erGain: 0.72,
    tapsMs: [10.0, 21.0, 36.0, 56.0, 84.0, 122.0],
    dims: { l: 62.0, w: 12.0, h: 11.5 },
    spaceType: 'indoor', geometry: 'hall',
    provenance: 'Painted Steel Bars & Concrete Tiers · Metallic Bright Flutter',
    seed: 1259
  },
  {
    name: 'Concrete Grain Silo',
    rt60Low: 7.40, rt60Mid: 6.20, rt60High: 3.10,
    predelayMs: 16, density: 0.98, erGain: 0.64,
    tapsMs: [14.0, 28.0, 44.0, 62.0, 84.0],
    resonantModes: [
      { f: 82, amp: 0.022, rt: 5.5 },
      { f: 164, amp: 0.015, rt: 4.1 }
    ],
    dims: { l: 10.0, w: 10.0, h: 36.0 },
    spaceType: 'indoor', geometry: 'dome',
    provenance: 'Tall Cylindrical Concrete Shaft · Towering Circular Ring',
    seed: 1277
  },
  {
    name: 'Japanese Teahouse (Tatami)',
    rt60Low: 0.36, rt60Mid: 0.28, rt60High: 0.20,
    predelayMs: 3, density: 0.80, erGain: 0.28,
    tapsMs: [3.2, 6.4, 10.8, 16.5],
    dims: { l: 3.6, w: 2.7, h: 2.4 },
    spaceType: 'indoor', geometry: 'room',
    provenance: 'Shoji Paper, Cedar & Woven Tatami · Soft Intimate Quietude',
    seed: 1289
  },
  {
    name: 'Motown Studio A (Hitsville)',
    rt60Low: 0.72, rt60Mid: 0.58, rt60High: 0.38,
    predelayMs: 6, density: 0.86, erGain: 0.44,
    tapsMs: [6.2, 11.4, 18.2, 27.0, 38.5],
    dims: { l: 8.5, w: 7.0, h: 3.2 },
    spaceType: 'indoor', geometry: 'room',
    provenance: 'Basement Linoleum & Wood Paneling · Punchy Vintage Glue',
    seed: 1297
  },
  {
    name: 'Olympic Swimming Pool (Empty)',
    rt60Low: 4.30, rt60Mid: 4.65, rt60High: 3.85,
    predelayMs: 18, density: 0.96, erGain: 0.70,
    tapsMs: [16.0, 31.0, 50.0, 74.0, 104.0],
    dims: { l: 50.0, w: 25.0, h: 12.0 },
    spaceType: 'indoor', geometry: 'hall',
    provenance: 'Glazed Ceramic Basin & Concrete Deck · High-Energy Splashy Tail',
    seed: 1307
  }
];

export const AcousticDSP = (() => {
  function fft(re, im, inverse = false) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) {
      let bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) {
        let t = re[i]; re[i] = re[j]; re[j] = t;
        t = im[i]; im[i] = im[j]; im[j] = t;
      }
    }
    const sign = inverse ? 1 : -1;
    for (let len = 2; len <= n; len <<= 1) {
      const half = len >> 1;
      const ang = (sign * 2 * Math.PI) / len;
      const wStepR = Math.cos(ang);
      const wStepI = Math.sin(ang);
      for (let i = 0; i < n; i += len) {
        let wR = 1, wI = 0;
        for (let j = 0; j < half; j++) {
          const uR = re[i + j], uI = im[i + j];
          const vR = re[i + j + half] * wR - im[i + j + half] * wI;
          const vI = re[i + j + half] * wI + im[i + j + half] * wR;
          re[i + j] = uR + vR; im[i + j] = uI + vI;
          re[i + j + half] = uR - vR; im[i + j + half] = uI - vI;
          const nextWR = wR * wStepR - wI * wStepI;
          wI = wR * wStepI + wI * wStepR;
          wR = nextWR;
        }
      }
    }
    if (inverse) {
      const invN = 1 / n;
      for (let i = 0; i < n; i++) { re[i] *= invN; im[i] *= invN; }
    }
  }

  function nextPow2(v) {
    let p = 1;
    while (p < v) p <<= 1;
    return p;
  }

  function generateLogSweep(sampleRate = 48000, duration = 3.0, fStart = 40, fEnd = 18000) {
    const count = Math.max(1024, Math.floor(duration * sampleRate));
    const sweep = new Float32Array(count);
    const inverse = new Float32Array(count);

    const w1 = 2 * Math.PI * fStart;
    const w2 = 2 * Math.PI * fEnd;
    const lnRatio = Math.log(w2 / w1);
    const k = (duration * w1) / lnRatio;
    const l = duration / lnRatio;
    const fadeIn = Math.min(Math.floor(count / 10), Math.floor(0.03 * sampleRate));
    const fadeOut = Math.min(Math.floor(count / 10), Math.floor(0.05 * sampleRate));

    for (let i = 0; i < count; i++) {
      const t = i / sampleRate;
      let s = Math.sin(k * (Math.exp(t / l) - 1));
      if (i < fadeIn) s *= 0.5 * (1 - Math.cos((Math.PI * i) / Math.max(1, fadeIn)));
      else if (i > count - fadeOut) s *= 0.5 * (1 - Math.cos((Math.PI * (count - 1 - i)) / Math.max(1, fadeOut)));
      sweep[i] = s * 0.75;
    }

    let energy = 0;
    for (let i = 0; i < count; i++) {
      const rev = count - 1 - i;
      inverse[i] = sweep[rev] * Math.exp(-(rev / sampleRate) / l);
      energy += sweep[i] * sweep[i];
    }
    if (energy > 1e-6) {
      const norm = 1 / Math.sqrt(energy);
      for (let i = 0; i < count; i++) inverse[i] *= norm;
    }
    return { sweep, inverse };
  }

  function deconvolve(recorded, inverse, sampleRate) {
    const fftSize = nextPow2(recorded.length + inverse.length);
    const recR = new Float32Array(fftSize), recI = new Float32Array(fftSize);
    const invR = new Float32Array(fftSize), invI = new Float32Array(fftSize);
    recR.set(recorded); invR.set(inverse);
    fft(recR, recI, false); fft(invR, invI, false);

    const outR = new Float32Array(fftSize), outI = new Float32Array(fftSize);
    for (let i = 0; i < fftSize; i++) {
      outR[i] = recR[i] * invR[i] - recI[i] * invI[i];
      outI[i] = recR[i] * invI[i] + recI[i] * invR[i];
    }
    fft(outR, outI, true);

    let peakVal = 0, peakIdx = 0;
    const searchLimit = Math.min(outR.length, recorded.length);
    for (let i = 0; i < searchLimit; i++) {
      const m = Math.abs(outR[i]);
      if (m > peakVal) { peakVal = m; peakIdx = i; }
    }

    const pre = Math.floor(0.002 * sampleRate);
    // Allow long reverb tails (churches, halls, outdoor canyons) up to 10s;
    // the noise-floor trimmer below still cleanly trims dry rooms.
    const post = Math.floor(10.0 * sampleRate);
    const start = Math.max(0, peakIdx - pre);
    let sliced = outR.slice(start, Math.min(outR.length, start + pre + post));

    // Measure pre-peak anti-causal noise floor so dry rooms aren't padded with 2s of mic noise
    const nfStart = Math.max(0, peakIdx - Math.floor(0.18 * sampleRate));
    const nfEnd = Math.max(nfStart, peakIdx - Math.floor(0.015 * sampleRate));
    let nfSq = 0, nfCount = 0;
    for (let i = nfStart; i < nfEnd; i++) { nfSq += outR[i] * outR[i]; nfCount++; }
    const noiseRms = nfCount > 64 ? Math.sqrt(nfSq / nfCount) : peakVal * 0.005;

    const winLen = Math.max(128, Math.floor(0.015 * sampleRate));
    const minKeep = Math.min(sliced.length, pre + Math.floor(0.18 * sampleRate));
    let cutIdx = sliced.length;
    let belowStreak = 0;
    for (let i = minKeep; i + winLen <= sliced.length; i += winLen) {
      let wSq = 0;
      for (let j = i; j < i + winLen; j++) wSq += sliced[j] * sliced[j];
      const wRms = Math.sqrt(wSq / winLen);
      if (wRms < noiseRms * 2.2) {
        belowStreak++;
        if (belowStreak >= 2) {
          cutIdx = Math.min(sliced.length, i + Math.floor(0.04 * sampleRate));
          break;
        }
      } else {
        belowStreak = 0;
      }
    }
    sliced = sliced.slice(0, cutIdx);
    const fadeSamples = Math.min(sliced.length >> 1, Math.floor(0.06 * sampleRate));
    for (let i = 0; i < fadeSamples; i++) {
      const idx = sliced.length - fadeSamples + i;
      sliced[idx] *= 0.5 * (1 + Math.cos((Math.PI * i) / Math.max(1, fadeSamples)));
    }

    let maxMag = 0;
    for (let i = 0; i < sliced.length; i++) maxMag = Math.max(maxMag, Math.abs(sliced[i]));
    if (maxMag > 1e-6) {
      const norm = 0.9 / maxMag;
      for (let i = 0; i < sliced.length; i++) sliced[i] *= norm;
    }
    return sliced;
  }

  function applyCalibration(roomIR, calIR) {
    if (!roomIR?.length || !calIR?.length) return roomIR;
    // Window STD calibration strictly to 32ms direct speaker/mic response so no noise tail smears in
    const calWin = Math.min(calIR.length, 1536);
    const calClean = new Float32Array(calWin);
    for (let i = 0; i < calWin; i++) {
      const fade = i > calWin * 0.5 ? 0.5 * (1 + Math.cos((Math.PI * (i - calWin * 0.5)) / (calWin * 0.5))) : 1.0;
      calClean[i] = calIR[i] * fade;
    }

    const fftSize = nextPow2(Math.max(roomIR.length, calClean.length));
    const rR = new Float32Array(fftSize), rI = new Float32Array(fftSize);
    const cR = new Float32Array(fftSize), cI = new Float32Array(fftSize);
    rR.set(roomIR); cR.set(calClean);
    fft(rR, rI, false); fft(cR, cI, false);

    let powerSum = 0;
    const half = fftSize >> 1;
    for (let k = 1; k < half; k++) powerSum += cR[k] * cR[k] + cI[k] * cI[k];
    const lambda = Math.max(1e-8, powerSum / Math.max(1, half - 1)) * 0.035;

    const outR = new Float32Array(fftSize), outI = new Float32Array(fftSize);
    for (let k = 0; k < fftSize; k++) {
      const den = cR[k] * cR[k] + cI[k] * cI[k] + lambda;
      outR[k] = (rR[k] * cR[k] + rI[k] * cI[k]) / den;
      outI[k] = (rI[k] * cR[k] - rR[k] * cI[k]) / den;
    }
    fft(outR, outI, true);

    let sliced = outR.slice(0, roomIR.length);
    let peakVal = 0, peakIdx = 0;
    for (let i = 0; i < Math.min(sliced.length, 4096); i++) {
      const m = Math.abs(sliced[i]);
      if (m > peakVal) { peakVal = m; peakIdx = i; }
    }
    if (peakIdx > 96) {
      const aligned = new Float32Array(sliced.length);
      aligned.set(sliced.subarray(peakIdx - 96));
      sliced = aligned;
    }
    let maxMag = 0;
    for (let i = 0; i < sliced.length; i++) maxMag = Math.max(maxMag, Math.abs(sliced[i]));
    if (maxMag > 1e-6) {
      const norm = 0.9 / maxMag;
      for (let i = 0; i < sliced.length; i++) sliced[i] *= norm;
    }
    return sliced;
  }

  function estimateDecay(edcDb, startDb, endDb, scaleFactor, sampleRate) {
    let iStart = edcDb.findIndex((v) => v <= startDb);
    if (iStart < 0) iStart = 0;
    let iEnd = -1;
    for (let i = iStart; i < edcDb.length; i++) {
      if (edcDb[i] <= endDb) { iEnd = i; break; }
    }
    if (iEnd > iStart) {
      return Math.max(0.12, Math.min(6.0, ((iEnd - iStart) / sampleRate) * scaleFactor));
    }
    return 0.45;
  }

  function computeLogSpectrum(ir, sampleRate, bins = 64, fftSize = 32768) {
    // 32,768-pt FFT gives 1.46 Hz/bin resolution at 48 kHz so low-end standing waves are sharply resolved.
    const size = Math.max(1024, fftSize);
    const re = new Float32Array(size), im = new Float32Array(size);
    for (let i = 0; i < Math.min(ir.length, size); i++) re[i] = ir[i];
    fft(re, im, false);

    const half = size >> 1;
    const mags = new Float32Array(half);
    let maxMag = 1e-6;
    for (let k = 1; k < half; k++) {
      const m = Math.hypot(re[k], im[k]);
      mags[k] = m;
      if (m > maxMag) maxMag = m;
    }
    const magDb = new Float32Array(half);
    for (let k = 1; k < half; k++) magDb[k] = Math.max(-80, 20 * Math.log10(Math.max(1e-5, mags[k] / maxMag)));

    const result = new Array(bins).fill(-80);
    const fMin = 30, fMax = Math.min(18000, sampleRate * 0.45);
    for (let b = 0; b < bins; b++) {
      const f0 = fMin * Math.pow(fMax / fMin, b / bins);
      const f1 = fMin * Math.pow(fMax / fMin, (b + 1) / bins);
      const k0 = Math.max(1, Math.floor((f0 * size) / sampleRate));
      const k1 = Math.min(half - 1, Math.max(k0, Math.floor((f1 * size) / sampleRate)));
      let sum = 0;
      for (let k = k0; k <= k1; k++) sum += magDb[k];
      result[b] = sum / (k1 - k0 + 1);
    }
    return result;
  }

  function classifyTag(rt60, spectrumDb) {
    const c = Math.min(16, spectrumDb.length) || 1;
    const lowAvg = spectrumDb.slice(0, c).reduce((a, b) => a + b, 0) / c;
    const highAvg = spectrumDb.slice(-c).reduce((a, b) => a + b, 0) / c;
    const bright = highAvg > lowAvg - 7;

    if (rt60 < 0.40) return bright ? 'Tight Booth' : 'Dry Studio';
    if (rt60 < 0.85) return bright ? 'Live Room' : 'Warm Lounge';
    if (rt60 < 1.55) return bright ? 'Tiled Hall' : 'Wood Chamber';
    if (rt60 < 2.50) return bright ? 'Concrete Atrium' : 'Concert Hall';
    return bright ? 'Stone Nave' : 'Gothic Cathedral';
  }

  function analyze(ir, sampleRate) {
    if (!ir || !ir.length) {
      return {
        rt60: 0.4, edt: 0.3, clarityC50: 8.0, warmthBR: 1.0, envelopment: 35,
        bandRT60: [0.4, 0.4, 0.4, 0.35, 0.3, 0.25],
        etcEnvelope: new Array(120).fill(-80),
        reflections: [],
        spectrumDb: new Array(64).fill(-40),
        acousticTag: 'Empty'
      };
    }

    let peakVal = 0, peakIdx = 0;
    const alignLimit = Math.min(ir.length, Math.floor(0.1 * sampleRate));
    for (let i = 0; i < alignLimit; i++) {
      const m = Math.abs(ir[i]);
      if (m > peakVal) { peakVal = m; peakIdx = i; }
    }
    const tail = ir.subarray ? ir.subarray(peakIdx) : ir.slice(peakIdx);
    const n = tail.length;

    const sq = new Float32Array(n);
    for (let i = 0; i < n; i++) sq[i] = tail[i] * tail[i];

    const schroeder = new Float64Array(n);
    let running = 0;
    for (let i = n - 1; i >= 0; i--) {
      running += sq[i];
      schroeder[i] = running;
    }

    const totalE = Math.max(1e-12, schroeder[0]);
    const edcDb = new Float32Array(n);
    for (let i = 0; i < n; i++) edcDb[i] = Math.max(-80, 10 * Math.log10(Math.max(1e-8, schroeder[i] / totalE)));

    const edt = estimateDecay(edcDb, 0, -10, 6.0, sampleRate);
    const rt60 = estimateDecay(edcDb, -5, -25, 3.0, sampleRate);

    const split50 = Math.min(n, Math.floor(0.05 * sampleRate));
    const split80 = Math.min(n, Math.floor(0.08 * sampleRate));
    let earlyE = 0, lateE = 0, late80 = 0;
    for (let i = 0; i < split50; i++) earlyE += sq[i];
    for (let i = split50; i < n; i++) lateE += sq[i];
    for (let i = split80; i < n; i++) late80 += sq[i];
    const clarityC50 = 10 * Math.log10(Math.max(1e-6, earlyE) / Math.max(1e-6, lateE));
    const envelopment = Math.round(Math.max(8, Math.min(99, (late80 / Math.max(1e-8, earlyE + lateE)) * 115)));

    const etcSamples = Math.min(n, Math.floor(0.6 * sampleRate));
    const binCount = 120;
    const step = Math.max(1, Math.floor(etcSamples / binCount));
    const etcEnvelope = new Array(binCount).fill(-80);
    const peakSq = Math.max(1e-9, peakVal * peakVal);
    for (let b = 0; b < binCount; b++) {
      const s = b * step, e = Math.min(etcSamples, s + step);
      let localMax = 0;
      for (let j = s; j < e; j++) if (sq[j] > localMax) localMax = sq[j];
      etcEnvelope[b] = Math.max(-80, Math.min(0, 10 * Math.log10(Math.max(1e-8, localMax / peakSq))));
    }

    const minRefl = Math.floor(0.003 * sampleRate);
    const maxRefl = Math.min(n - 2, Math.floor(0.24 * sampleRate));
    const candidates = [];
    for (let i = minRefl + 1; i < maxRefl; i++) {
      const m = Math.abs(tail[i]);
      if (m > Math.abs(tail[i - 1]) && m >= Math.abs(tail[i + 1])) {
        const db = 20 * Math.log10(Math.max(1e-5, m / Math.max(1e-5, peakVal)));
        if (db > -36) candidates.push({ idx: i, db });
      }
    }
    candidates.sort((a, b) => b.db - a.db);
    const reflections = [];
    for (const c of candidates) {
      const tSec = c.idx / sampleRate;
      const tMs = tSec * 1000;
      if (reflections.every((p) => Math.abs(p.timeMs - tMs) > 4.5)) {
        reflections.push({ timeMs: tMs, distanceMeters: tSec * 343.0, amplitudeDb: c.db });
        if (reflections.length >= 5) break;
      }
    }
    reflections.sort((a, b) => a.timeMs - b.timeMs);

    const spectrumDb = computeLogSpectrum(tail, sampleRate, 64, 32768);
    const hiResSpectrumDb = computeLogSpectrum(tail, sampleRate, 192, 32768);
    const bandCenters = [125, 250, 500, 1000, 2000, 4000];
    const bandRT60 = bandCenters.map((fc) => {
      const idx = Math.min(63, Math.max(0, Math.floor((Math.log10(fc / 30) / Math.log10(18000 / 30)) * 63)));
      const tilt = Math.max(0.45, Math.min(1.55, 1.0 + (spectrumDb[idx] + 24) * 0.018));
      return Math.max(0.12, Math.min(5.5, rt60 * tilt));
    });

    const warmthBR = Number(((bandRT60[0] + bandRT60[1]) / Math.max(0.1, bandRT60[2] + bandRT60[3])).toFixed(2));

    return {
      rt60, edt, clarityC50, warmthBR, envelopment,
      bandRT60, etcEnvelope, reflections, spectrumDb, hiResSpectrumDb,
      acousticTag: classifyTag(rt60, spectrumDb)
    };
  }

  function synthesizeStereoRoomIR(preset, sampleRate = 48000, seedOffset = 0) {
    // Ensure the full decay tail AND every discrete echo finishes naturally.
    // For canyon/outdoor spaces with late taps, leave generous post-tap decay time
    // (Grand Canyon echoes were previously cut off at 2.19s / 4.5s).
    const taps = preset.tapsMs || [0];
    const lastTapSec = Math.max(...taps, 0) / 1000;
    const isEchoSpace = preset.geometry === 'canyon' || preset.spaceType === 'outdoor';
    const tailAfterLastTap = isEchoSpace
      ? Math.max(2.6, preset.rt60Low * 1.8)
      : Math.max(1.2, preset.rt60Low * 0.6);
    const decaySec = preset.rt60Low * (isEchoSpace ? 1.8 : 1.55);
    const maxSec = Math.min(18.0, Math.max(1.0, decaySec, lastTapSec + tailAfterLastTap));
    const len = Math.floor(sampleRate * maxSec);
    const left = new Float32Array(len);
    const right = new Float32Array(len);
    left[0] = 0.88;
    right[0] = 0.88;

    let state = BigInt(preset.seed + seedOffset) + 0x9e3779b97f4a7c15n;
    const mask = (1n << 64n) - 1n;
    const nextUnit = () => {
      state = (state * 6364136223846793005n + 1442695040888963407n) & mask;
      return Number(state >> 33n) / 2147483648.0 * 2.0 - 1.0;
    };

    // Stereo early reflections & discrete distant cliff/stone echoes
    const pre = Math.floor(preset.predelayMs * 0.001 * sampleRate);
    (preset.tapsMs || []).forEach((ms, idx) => {
      const lIdx = Math.floor(ms * 0.001 * sampleRate);
      const rIdx = lIdx + Math.floor(((idx % 2 === 0 ? 1 : -1) * 0.85) * 0.001 * sampleRate);
      const amp = (preset.erGain / Math.pow(idx + 1, 0.72)) * (idx % 2 === 0 ? 1 : -0.88);
      if (ms > 120) {
        // Air-darkened scattered reflection packet for distant canyons/monoliths
        const spread = Math.floor(0.016 * sampleRate);
        let lp = 0;
        for (let k = 0; k < spread && lIdx + k < len; k++) {
          const env = Math.exp(-k / (spread * 0.35)) * amp * 0.24;
          lp = lp * 0.72 + nextUnit() * 0.28;
          if (lIdx + k > 0) left[lIdx + k] += lp * env;
          if (rIdx + k > 0 && rIdx + k < len) right[rIdx + k] += lp * env * 0.92;
        }
      } else {
        if (lIdx > 0 && lIdx < len) left[lIdx] += amp;
        if (rIdx > 0 && rIdx < len) right[rIdx] += amp * 0.94;
      }
    });

    // Dual-band stereo diffuse tail (low-end stone warmth outlasts high-frequency air-damped shimmer)
    const tauLow = preset.rt60Low / 6.907755;
    const tauHigh = preset.rt60High / 6.907755;
    const fadeInLen = Math.max(64, Math.floor(0.035 * sampleRate));
    let lpL = 0, lpR = 0;

    for (let i = pre; i < len; i++) {
      const t = (i - pre) / sampleRate;
      const swell = Math.min(1.0, (i - pre) / fadeInLen);
      const envLow = Math.exp(-t / tauLow) * swell * 0.20 * preset.density;
      const envHigh = Math.exp(-t / tauHigh) * swell * 0.14 * preset.density;

      const nL = nextUnit();
      const nR = nextUnit();
      lpL = lpL + 0.08 * (nL - lpL);
      lpR = lpR + 0.08 * (nR - lpR);

      const hpL = nL - lpL;
      const hpR = nR - lpR;
      left[i] += lpL * envLow + hpL * envHigh;
      right[i] += lpR * envLow + hpR * envHigh;
    }

    // Damped standing-wave granite/cavity eigenmodes (e.g. King's Chamber 117/121 Hz)
    if (preset.resonantModes && preset.resonantModes.length) {
      for (const m of preset.resonantModes) {
        const tauM = m.rt / 6.907755;
        const w = 2 * Math.PI * m.f;
        for (let i = pre; i < len; i++) {
          const t = (i - pre) / sampleRate;
          const swell = Math.min(1.0, (i - pre) / fadeInLen);
          const env = Math.exp(-t / tauM) * swell * m.amp;
          left[i] += Math.sin(w * t) * env;
          right[i] += Math.sin(w * t + 0.45) * env;
        }
      }
    }

    let maxMag = 0;
    for (let i = 0; i < len; i++) maxMag = Math.max(maxMag, Math.abs(left[i]), Math.abs(right[i]));
    if (maxMag > 1e-6) {
      const norm = 0.9 / maxMag;
      for (let i = 0; i < len; i++) { left[i] *= norm; right[i] *= norm; }
    }
    return { left, right };
  }

  function resampleBuffer(input, fromRate, toRate) {
    if (!input || !input.length || Math.abs(fromRate - toRate) < 1) return input;
    const outLen = Math.max(1, Math.round((input.length * toRate) / fromRate));
    const out = new Float32Array(outLen);
    const ratio = (input.length - 1) / Math.max(1, outLen - 1);
    for (let i = 0; i < outLen; i++) {
      const pos = i * ratio;
      const idx = Math.floor(pos);
      const frac = pos - idx;
      const a = input[idx];
      const b = idx + 1 < input.length ? input[idx + 1] : a;
      out[i] = a + (b - a) * frac;
    }
    return out;
  }

  function interpolateStereoIR(positions, listenerX, listenerY, decayScale, damping, stereoWidth, sampleRate, wetOnly = false) {
    if (!positions || !positions.length) {
      const dry = new Float32Array([1.0]);
      return { left: dry, right: dry };
    }
    const maxLen = Math.min(
      Math.floor(sampleRate * 18.0),
      Math.max(...positions.map((p) => (p.irLeft || p.irSamples || []).length), 1)
    );
    const outL = new Float32Array(maxLen);
    const outR = new Float32Array(maxLen);

    const weights = positions.map((p) => {
      const d = Math.max(0.03, Math.hypot(p.x - listenerX, p.y - listenerY));
      return 1 / (d * d);
    });
    const wSum = Math.max(1e-6, weights.reduce((a, b) => a + b, 0));

    let hasTrueStereo = false;
    positions.forEach((p, idx) => {
      const w = weights[idx] / wSum;
      const srcL = p.irLeft || p.irSamples || [];
      const srcR = p.irRight || p.irSamples || [];
      if (p.irRight && p.irRight.length) hasTrueStereo = true;
      const lenL = Math.min(maxLen, srcL.length);
      const lenR = Math.min(maxLen, srcR.length);
      for (let i = 0; i < lenL; i++) outL[i] += srcL[i] * w;
      for (let i = 0; i < lenR; i++) outR[i] += srcR[i] * w;
    });

    // Standing proximity blend: closer to speaker = stronger direct sound, farther = lush enveloping tail
    const distFromFront = Math.max(0, Math.min(1, listenerY));
    const directGain = 1.15 - distFromFront * 0.45;
    const tailGain = 0.72 + distFromFront * 0.52;

    const alpha = Math.max(0.05, Math.min(1.0, 1.0 - damping * 0.88));
    const decayRate = (1.0 - decayScale) * 2.8;
    const dryCutoff = Math.floor(0.004 * sampleRate);
    const wetStartFade = Math.floor(0.002 * sampleRate);
    let lpL = 0, lpR = 0;

    for (let i = 0; i < maxLen; i++) {
      const t = i / sampleRate;
      const env = Math.exp(-decayRate * t);
      let scale = i <= dryCutoff ? directGain : tailGain * env;
      if (wetOnly && i < wetStartFade) scale *= (i / Math.max(1, wetStartFade));
      const xL = outL[i] * scale;
      const xR = outR[i] * scale;
      if (i > dryCutoff) {
        lpL = lpL + alpha * (xL - lpL);
        lpR = lpR + alpha * (xR - lpR);
        outL[i] = lpL;
        outR[i] = lpR;
      } else {
        outL[i] = xL; outR[i] = xR;
        lpL = xL; lpR = xR;
      }
    }

    if (wetOnly) {
      // Smooth L2 loudness matching across dry rooms and vast cathedrals so switching spaces stays even
      let totalE = 0;
      for (let i = 0; i < maxLen; i++) totalE += outL[i] * outL[i] + outR[i] * outR[i];
      const l2 = Math.sqrt(totalE * 0.5);
      const gain = l2 > 0.48 ? (0.48 / l2) : Math.min(1.4, 0.38 / Math.max(0.22, l2));
      for (let i = 0; i < maxLen; i++) { outL[i] *= gain; outR[i] *= gain; }
    }

    if (hasTrueStereo) {
      // Mid/Side width adjustment for true stereo IRs
      const sideScale = stereoWidth * 1.25;
      for (let i = 0; i < maxLen; i++) {
        const mid = 0.5 * (outL[i] + outR[i]);
        const side = 0.5 * (outL[i] - outR[i]) * sideScale;
        outL[i] = mid + side;
        outR[i] = mid - side;
      }
      return { left: outL, right: outR };
    }

    // Mono-capture stereoization via Haas + late decorrelation
    const haasDelay = Math.floor(sampleRate * 0.00055 * stereoWidth);
    const crossfadeStart = Math.floor(0.012 * sampleRate);
    const rightDec = new Float32Array(maxLen);
    for (let i = 0; i < maxLen; i++) {
      const src = i - haasDelay;
      const delayed = src >= 0 && src < maxLen ? outL[src] : 0;
      const blend = i > crossfadeStart ? 1.0 - stereoWidth * 0.35 : 1.0;
      const flip = i > crossfadeStart && Math.floor(i / 17) % 2 === 1 ? 1.0 - stereoWidth * 0.5 : 1.0;
      rightDec[i] = delayed * blend * flip;
    }
    return { left: outL, right: rightDec };
  }

  function synthesizeAudition(preset, sampleRate = 48000) {
    if (preset === 'Chord') {
      const count = Math.floor(sampleRate * 0.55);
      const out = new Float32Array(count);
      [220.0, 277.18, 329.63, 440.0, 554.37].forEach((f, idx) => {
        const offset = idx * Math.floor(0.022 * sampleRate);
        for (let i = offset; i < count; i++) {
          const t = (i - offset) / sampleRate;
          const env = Math.exp(-t * 6.2) * Math.min(1.0, t / 0.004);
          out[i] += (Math.sin(2 * Math.PI * f * t) + 0.35 * Math.sin(4 * Math.PI * f * t) * Math.exp(-t * 10)) * env * 0.22;
        }
      });
      return out;
    }
    if (preset === 'Snare') {
      const count = Math.floor(sampleRate * 0.16);
      const out = new Float32Array(count);
      for (let i = 0; i < count; i++) {
        const t = i / sampleRate;
        const body = Math.sin(2 * Math.PI * 185 * t * Math.exp(-t * 14)) * Math.exp(-t * 28);
        const snap = (Math.random() * 2 - 1) * Math.exp(-t * 36);
        out[i] = (body * 0.55 + snap * 0.55) * 0.75;
      }
      return out;
    }
    const count = Math.floor(sampleRate * 0.65);
    const out = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const t = i / sampleRate;
      const env = Math.sin(Math.PI * (i / count));
      const f0 = 261.63 * (1 + 0.012 * Math.sin(2 * Math.PI * 5.2 * t));
      out[i] = (0.6 * Math.sin(2 * Math.PI * f0 * t) + 0.3 * Math.sin(2 * Math.PI * f0 * 2 * t) + 0.18 * Math.sin(2 * Math.PI * f0 * 3 * t)) * env * 0.42;
    }
    return out;
  }

  function encodeWAV(left, right, sampleRate = 48000) {
    const frames = Math.min(left.length, right.length);
    const dataSize = frames * 4;
    const buffer = new ArrayBuffer(44 + dataSize);
    const view = new DataView(buffer);
    const writeStr = (o, s) => { for (let i = 0; i < s.length; i++) view.setUint8(o + i, s.charCodeAt(i)); };
    writeStr(0, 'RIFF'); view.setUint32(4, 36 + dataSize, true);
    writeStr(8, 'WAVE'); writeStr(12, 'fmt ');
    view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 2, true);
    view.setUint32(24, Math.floor(sampleRate), true); view.setUint32(28, Math.floor(sampleRate) * 4, true);
    view.setUint16(32, 4, true); view.setUint16(34, 16, true);
    writeStr(36, 'data'); view.setUint32(40, dataSize, true);

    let ptr = 44;
    for (let i = 0; i < frames; i++) {
      view.setInt16(ptr, Math.max(-1, Math.min(1, left[i])) * 32767, true);
      view.setInt16(ptr + 2, Math.max(-1, Math.min(1, right[i])) * 32767, true);
      ptr += 4;
    }
    return new Blob([buffer], { type: 'audio/wav' });
  }

  function extractLiveVisuals(samples) {
    if (!samples || !samples.length) return { rms: 0, wave: new Array(64).fill(0), bars: new Array(48).fill(0.05) };
    let sumSq = 0;
    for (let i = 0; i < samples.length; i++) sumSq += samples[i] * samples[i];
    const rms = Math.min(1, Math.sqrt(sumSq / samples.length) * 5.0);

    const wave = new Array(64);
    const step = Math.max(1, Math.floor(samples.length / 64));
    for (let i = 0; i < 64; i++) wave[i] = Math.max(-1, Math.min(1, samples[Math.min(samples.length - 1, i * step)] * 2.5));

    const fftSize = 512, re = new Float32Array(fftSize), im = new Float32Array(fftSize);
    for (let i = 0; i < Math.min(samples.length, fftSize); i++) re[i] = samples[i];
    fft(re, im, false);
    const bars = new Array(48);
    for (let b = 0; b < 48; b++) {
      const k = 1 + Math.floor((b * 240) / 48);
      bars[b] = Math.min(1, Math.max(0.05, Math.log10(1 + Math.hypot(re[k], im[k]) * 4) * 0.45));
    }
    return { rms, wave, bars };
  }

  function computeIRSpectrogram(ir, sampleRate = 48000, timeSlices = 160, freqBins = 192, fftSize = 4096) {
    if (!ir || !ir.length) {
      return { timeSlices, freqBins, fftSize, rawBins: fftSize >> 1, durationSec: 1.0, grid: new Float32Array(timeSlices * freqBins) };
    }
    const half = fftSize >> 1;
    const hann = new Float32Array(fftSize);
    for (let i = 0; i < fftSize; i++) hann[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (fftSize - 1)));

    const durationSec = Math.min(18.0, Math.max(0.6, ir.length / sampleRate));
    const maxSample = Math.max(fftSize, Math.min(ir.length, Math.floor(durationSec * sampleRate)));
    const rawDb = new Float32Array(timeSlices * freqBins);
    let globalPeak = 1e-7;

    const fMin = 25;
    const fMax = Math.min(18000, sampleRate * 0.45);
    const binRanges = [];
    for (let b = 0; b < freqBins; b++) {
      const f0 = fMin * Math.pow(fMax / fMin, b / freqBins);
      const f1 = fMin * Math.pow(fMax / fMin, (b + 1) / freqBins);
      const k0 = Math.max(1, Math.floor((f0 * fftSize) / sampleRate));
      const k1 = Math.min(half - 1, Math.max(k0, Math.floor((f1 * fftSize) / sampleRate)));
      binRanges.push([k0, k1]);
    }

    const re = new Float32Array(fftSize);
    const im = new Float32Array(fftSize);
    const mags = new Float32Array(half);

    for (let t = 0; t < timeSlices; t++) {
      const frac = t / Math.max(1, timeSlices - 1);
      // Slight power curve gives fine resolution on direct + early wall reflections AND full tail
      const center = Math.floor(Math.pow(frac, 1.32) * (maxSample - fftSize * 0.5));
      const start = Math.max(0, center - (fftSize >> 1));
      re.fill(0);
      im.fill(0);
      for (let i = 0; i < fftSize; i++) {
        const idx = start + i;
        if (idx < ir.length) re[i] = ir[idx] * hann[i];
      }
      fft(re, im, false);
      for (let k = 1; k < half; k++) mags[k] = Math.hypot(re[k], im[k]);

      for (let b = 0; b < freqBins; b++) {
        const [k0, k1] = binRanges[b];
        let sum = 0;
        for (let k = k0; k <= k1; k++) sum += mags[k];
        const avg = sum / (k1 - k0 + 1);
        if (avg > globalPeak) globalPeak = avg;
        rawDb[t * freqBins + b] = avg;
      }
    }

    const grid = new Float32Array(timeSlices * freqBins);
    const minDb = -78;
    for (let i = 0; i < rawDb.length; i++) {
      const db = 20 * Math.log10(Math.max(1e-7, rawDb[i] / globalPeak));
      grid[i] = Math.max(0, Math.min(1, (db - minDb) / -minDb));
    }
    return { timeSlices, freqBins, fftSize, rawBins: half, durationSec, grid };
  }

  function generatePingBurst(sampleRate = 48000, pingCount = 5, spacingSec = 0.72) {
    const pingLen = Math.floor(0.0035 * sampleRate);
    const singlePing = new Float32Array(pingLen);
    for (let i = 0; i < pingLen; i++) {
      const t = i / sampleRate;
      const win = Math.sin((Math.PI * i) / (pingLen - 1));
      const freq = 380 + (i / pingLen) * 5800;
      singlePing[i] = Math.sin(2 * Math.PI * freq * t) * win * 0.88;
    }
    const spacingSamples = Math.floor(spacingSec * sampleRate);
    const totalLen = spacingSamples * pingCount + Math.floor(1.4 * sampleRate);
    const burst = new Float32Array(totalLen);
    for (let p = 0; p < pingCount; p++) {
      const off = p * spacingSamples;
      for (let i = 0; i < pingLen; i++) burst[off + i] = singlePing[i];
    }
    return { burst, singlePing, spacingSamples };
  }

  function extractPingIR(recorded, singlePing, spacingSamples, pingCount, sampleRate) {
    // Locate first direct ping via cross-correlation energy peak
    const searchEnd = Math.min(recorded.length - singlePing.length, Math.floor(spacingSamples * 1.5));
    let bestIdx = 0, bestCorr = -1;
    for (let i = 0; i < searchEnd; i += 2) {
      let sum = 0;
      for (let j = 0; j < singlePing.length; j++) sum += recorded[i + j] * singlePing[j];
      const mag = Math.abs(sum);
      if (mag > bestCorr) { bestCorr = mag; bestIdx = i; }
    }
    const tailLen = Math.min(spacingSamples - 128, Math.floor(1.5 * sampleRate));
    const pre = Math.floor(0.002 * sampleRate);
    const out = new Float32Array(tailLen);
    let count = 0;
    for (let p = 0; p < pingCount; p++) {
      const start = bestIdx + p * spacingSamples - pre;
      if (start < 0 || start + tailLen > recorded.length) continue;
      for (let i = 0; i < tailLen; i++) out[i] += recorded[start + i];
      count++;
    }
    let trimmed = out;
    if (count > 0) {
      let maxMag = 0;
      for (let i = 0; i < tailLen; i++) { out[i] /= count; maxMag = Math.max(maxMag, Math.abs(out[i])); }
      // Trim ping tail at noise floor as well
      const nfTailStart = Math.floor(tailLen * 0.78);
      let nfSq = 0;
      for (let i = nfTailStart; i < tailLen; i++) nfSq += out[i] * out[i];
      const noiseRms = Math.sqrt(nfSq / Math.max(1, tailLen - nfTailStart));
      const winLen = Math.max(128, Math.floor(0.015 * sampleRate));
      let cutIdx = tailLen;
      for (let i = Math.floor(0.15 * sampleRate); i + winLen <= tailLen; i += winLen) {
        let wSq = 0;
        for (let j = i; j < i + winLen; j++) wSq += out[j] * out[j];
        if (Math.sqrt(wSq / winLen) < noiseRms * 2.2) { cutIdx = i + Math.floor(0.04 * sampleRate); break; }
      }
      trimmed = out.slice(0, Math.min(tailLen, cutIdx));
      if (maxMag > 1e-6) {
        const norm = 0.9 / maxMag;
        for (let i = 0; i < trimmed.length; i++) trimmed[i] *= norm;
      }
    }
    return trimmed;
  }

  function detectRoomResonances(ir, sampleRate = 48000, maxPeaks = 5) {
    if (!ir || !ir.length) return [];
    const fftSize = 16384;
    const re = new Float32Array(fftSize), im = new Float32Array(fftSize);
    const len = Math.min(ir.length, fftSize);
    for (let i = 0; i < len; i++) {
      const win = 0.5 * (1 - Math.cos((2 * Math.PI * i) / Math.max(1, len - 1)));
      re[i] = ir[i] * win;
    }
    fft(re, im, false);

    const kMin = Math.max(2, Math.floor((35 * fftSize) / sampleRate));
    const kMax = Math.min((fftSize >> 1) - 1, Math.ceil((450 * fftSize) / sampleRate));
    const dbBins = [];
    let maxMag = 1e-7;
    const mags = new Float32Array(kMax + 1);
    for (let k = kMin; k <= kMax; k++) {
      mags[k] = Math.hypot(re[k], im[k]);
      if (mags[k] > maxMag) maxMag = mags[k];
    }
    for (let k = kMin; k <= kMax; k++) {
      dbBins.push({ k, freq: (k * sampleRate) / fftSize, db: 20 * Math.log10(Math.max(1e-6, mags[k] / maxMag)) });
    }

    const candidates = [];
    for (let i = 1; i < dbBins.length - 1; i++) {
      const cur = dbBins[i];
      if (cur.db > dbBins[i - 1].db && cur.db >= dbBins[i + 1].db) {
        const slice = dbBins.slice(Math.max(0, i - 8), Math.min(dbBins.length, i + 9)).map((x) => x.db).sort((a, b) => a - b);
        const medianDb = slice[Math.floor(slice.length / 2)];
        const prom = cur.db - medianDb;
        if (prom > 2.0) {
          const lambdaMeters = 343.0 / cur.freq;
          const label = cur.freq < 75 ? 'Sub Boom' : (cur.freq < 150 ? 'Muddy Bass' : (cur.freq < 250 ? 'Chest Mode' : 'Low-Mid'));
          candidates.push({
            freq: Math.round(cur.freq),
            db: Number(cur.db.toFixed(1)),
            prominenceDb: Number(prom.toFixed(1)),
            lambdaMeters: Number(lambdaMeters.toFixed(2)),
            halfWaveMeters: Number((lambdaMeters * 0.5).toFixed(2)),
            label
          });
        }
      }
    }

    candidates.sort((a, b) => b.prominenceDb - a.prominenceDb);
    const chosen = [];
    for (const c of candidates) {
      if (chosen.every((p) => Math.abs(p.freq - c.freq) >= 12)) {
        chosen.push(c);
        if (chosen.length >= maxPeaks) break;
      }
    }
    if (!chosen.length && dbBins.length) {
      const top = dbBins.reduce((a, b) => (b.db > a.db ? b : a), dbBins[0]);
      const lambdaMeters = 343.0 / top.freq;
      chosen.push({
        freq: Math.round(top.freq), db: Number(top.db.toFixed(1)), prominenceDb: 3.0,
        lambdaMeters: Number(lambdaMeters.toFixed(2)), halfWaveMeters: Number((lambdaMeters * 0.5).toFixed(2)),
        label: 'Primary Mode'
      });
    }
    return chosen.sort((a, b) => a.freq - b.freq);
  }

  function computeRoomModes(dims = { l: 4.8, w: 3.6, h: 2.6 }) {
    const l = Math.max(1.2, Number(dims?.l) || 4.8);
    const w = Math.max(1.2, Number(dims?.w) || 3.6);
    const h = Math.max(1.5, Number(dims?.h) || 2.6);
    const c = 343;
    const tuples = [
      [1, 0, 0, 'Length 1st'],
      [0, 1, 0, 'Width 1st'],
      [0, 0, 1, 'Height 1st'],
      [2, 0, 0, 'Length 2nd'],
      [1, 1, 0, 'Tangential'],
      [0, 2, 0, 'Width 2nd'],
      [2, 1, 0, 'Tangential']
    ];
    return tuples.map(([nx, ny, nz, kind]) => {
      const freq = Math.round((c / 2) * Math.sqrt((nx / l) ** 2 + (ny / w) ** 2 + (nz / h) ** 2));
      return { nx, ny, nz, freq, label: `${freq} Hz (${nx},${ny},${nz} · ${kind})` };
    }).sort((a, b) => a.freq - b.freq);
  }

  function goertzelMagDb(samples, freqHz, sampleRate) {
    const n = Math.min(samples.length, Math.floor(sampleRate * 1.2));
    if (n < 64) return -60;
    const omega = (2 * Math.PI * freqHz) / sampleRate;
    const coeff = 2 * Math.cos(omega);
    let q0 = 0, q1 = 0, q2 = 0;
    for (let i = 0; i < n; i++) {
      q0 = coeff * q1 - q2 + samples[i];
      q2 = q1;
      q1 = q0;
    }
    const power = Math.max(1e-12, q1 * q1 + q2 * q2 - q1 * q2 * coeff);
    const mag = Math.sqrt(power) / (n * 0.5);
    return 20 * Math.log10(Math.max(1e-6, mag));
  }

  function measureSpotPressuresAtFreq(positions = [], freqHz = 110, sampleRate = 48000) {
    if (!positions.length) return [];
    const targetF = Math.max(30, Math.min(2000, freqHz));
    const midRefs = [450, 720, 1150, 1750];
    const measured = positions.map((p) => {
      const ir = p.irLeft || p.irSamples;
      let db = -36;
      let refDb = -36;
      if (ir && ir.length >= 256) {
        db = goertzelMagDb(ir, targetF, sampleRate);
        refDb = midRefs.reduce((acc, mf) => acc + goertzelMagDb(ir, mf, sampleRate), 0) / midRefs.length;
      } else if (p.spectrumDb && p.spectrumDb.length >= 32) {
        const logIdx = Math.max(0, Math.min(p.spectrumDb.length - 1, Math.round((Math.log2(targetF / 40) / Math.log2(16000 / 40)) * (p.spectrumDb.length - 1))));
        db = p.spectrumDb[logIdx];
        refDb = p.spectrumDb.slice(18, 36).reduce((a, b) => a + b, 0) / 18;
      }
      const relativeDb = db - refDb;
      return {
        name: p.name,
        x: p.x ?? 0.5,
        y: p.y ?? 0.5,
        z: p.z ?? 0.45,
        db: Number(db.toFixed(1)),
        relativeDb: Number(relativeDb.toFixed(1))
      };
    });

    const relVals = measured.map((m) => m.relativeDb);
    const minR = Math.min(...relVals);
    const maxR = Math.max(...relVals);
    const span = Math.max(3.0, maxR - minR);
    return measured.map((m) => {
      const normRel = (m.relativeDb - minR) / span;
      const absBoost = Math.max(0, Math.min(1, (m.relativeDb + 8) / 16));
      const pressure01 = Math.max(0.08, Math.min(1.0, normRel * 0.6 + absBoost * 0.4));
      return { ...m, pressure01: Number(pressure01.toFixed(3)) };
    });
  }

  function extractTransientIR(recorded, sampleRate = 48000, isOutdoor = true) {
    const n = recorded.length;
    if (n < 512) return new Float32Array(Math.floor(sampleRate * 0.5));
    const sig = new Float32Array(n);
    if (isOutdoor) {
      // Single-pole 80 Hz high-pass wind filter
      const rc = 1.0 / (2 * Math.PI * 80.0);
      const dt = 1.0 / sampleRate;
      const alpha = rc / (rc + dt);
      let prevX = recorded[0], prevY = 0;
      for (let i = 0; i < n; i++) {
        prevY = alpha * (prevY + recorded[i] - prevX);
        prevX = recorded[i];
        sig[i] = prevY;
      }
    } else {
      sig.set(recorded);
    }

    // Measure initial ambient floor (50ms..350ms)
    const aStart = Math.min(n - 1, Math.floor(sampleRate * 0.05));
    const aEnd = Math.min(n, Math.floor(sampleRate * 0.35));
    let sumSq = 0;
    for (let i = aStart; i < aEnd; i++) sumSq += sig[i] * sig[i];
    const ambientRms = Math.sqrt(sumSq / Math.max(1, aEnd - aStart));
    const thresh = Math.max(0.08, ambientRms * 6.0);

    // Find first sharp transient onset and refine local peak within 15ms
    let onsetIdx = -1;
    let peakVal = 0;
    for (let i = aStart; i < n; i++) {
      const a = Math.abs(sig[i]);
      if (onsetIdx < 0 && a >= thresh) onsetIdx = i;
      if (onsetIdx >= 0 && i < onsetIdx + Math.floor(sampleRate * 0.015)) {
        if (a > peakVal) { peakVal = a; }
      }
      if (onsetIdx >= 0 && i >= onsetIdx + Math.floor(sampleRate * 0.015)) break;
    }
    if (onsetIdx < 0) {
      let maxIdx = 0;
      for (let i = 0; i < n; i++) if (Math.abs(sig[i]) > Math.abs(sig[maxIdx])) maxIdx = i;
      onsetIdx = maxIdx;
      peakVal = Math.abs(sig[maxIdx]) || 1e-4;
    }

    const pre = Math.floor(sampleRate * 0.002);
    const startIdx = Math.max(0, onsetIdx - pre);
    const maxLen = Math.min(Math.floor(sampleRate * 3.5), n - startIdx);
    const ir = new Float32Array(Math.max(512, maxLen));
    const gain = peakVal > 1e-4 ? 0.92 / peakVal : 1.0;

    // Noise-floor tail gate using sliding RMS
    const win = Math.max(64, Math.floor(sampleRate * 0.04));
    const floorGate = Math.max(1e-4, ambientRms * gain * 1.45);
    let fadeStart = maxLen;
    for (let i = Math.floor(sampleRate * 0.12); i + win < maxLen; i += win) {
      let wSq = 0;
      for (let k = 0; k < win; k++) {
        const v = sig[startIdx + i + k] * gain;
        wSq += v * v;
      }
      if (Math.sqrt(wSq / win) <= floorGate) {
        fadeStart = i;
        break;
      }
    }
    const fadeLen = Math.floor(sampleRate * 0.18);
    for (let i = 0; i < maxLen; i++) {
      let v = sig[startIdx + i] * gain;
      if (i > fadeStart) {
        const g = Math.max(0, 1 - (i - fadeStart) / Math.max(1, fadeLen));
        v *= g * g;
      }
      ir[i] = v;
    }
    return ir;
  }

  function estimateRoomDimensions(analysis, isOutdoor = false) {
    const rt = Math.max(0.12, Math.min(12.0, analysis?.rt60 || 0.6));
    const refs = (analysis?.reflections || []).map((r) => r.distanceMeters).filter((d) => Number.isFinite(d) && d > 1.2).sort((a, b) => a - b);

    if (isOutdoor) {
      const far = refs.length ? refs[refs.length - 1] : rt * 16.0;
      const span = Math.max(12.0, Math.min(80.0, far * 0.55));
      return {
        l: Number(span.toFixed(1)),
        w: Number((span * 0.72).toFixed(1)),
        h: Number(Math.max(8.0, Math.min(50.0, span * 0.45)).toFixed(1)),
        confidence: refs.length ? 'echo' : 'decay'
      };
    }

    // Rough decay-based characteristic length fallback (higher RT60 typically implies larger volume)
    const rtScale = Math.max(2.4, Math.min(38.0, 2.2 + Math.pow(rt, 1.32) * 5.2));
    if (refs.length >= 2) {
      // Strongest early reflection paths approximate wall-to-wall round-trip spans near center.
      // Weight early echo timing heavily so small reflective rooms (like tiled bathrooms) aren't overestimated.
      const d0 = refs[0];
      const d1 = refs[1];
      const d2 = refs[2] ?? d1 * 1.18;
      const rawL = (d2 * 0.85 + rtScale * 0.15);
      const rawW = (d1 * 0.85 + rtScale * 0.15);
      const rawH = Math.min(rawW * 0.92, Math.max(2.3, d0 * 0.65 + (rt > 1.8 ? rt * 1.4 : 0.35)));
      const l = Math.max(2.2, Math.min(48.0, Math.max(rawL, rawW)));
      const w = Math.max(1.8, Math.min(l, Math.min(rawL, rawW)));
      const h = Math.max(2.2, Math.min(22.0, rawH));
      return {
        l: Number(l.toFixed(1)),
        w: Number(w.toFixed(1)),
        h: Number(h.toFixed(1)),
        confidence: 'echo+decay'
      };
    }
    const l = Math.max(2.4, Math.min(42.0, rtScale));
    const w = Math.max(2.0, Math.min(32.0, l * 0.76));
    const h = Math.max(2.3, Math.min(18.0, Math.min(3.2 + rt * 1.35, w * 0.85)));
    return {
      l: Number(l.toFixed(1)),
      w: Number(w.toFixed(1)),
      h: Number(h.toFixed(1)),
      confidence: 'decay'
    };
  }

  return {
    generateLogSweep, deconvolve, applyCalibration, analyze, classifyTag,
    generatePingBurst, extractPingIR, extractTransientIR, resampleBuffer, detectRoomResonances,
    computeRoomModes, measureSpotPressuresAtFreq, estimateRoomDimensions,
    interpolateStereoIR, synthesizeStereoRoomIR, synthesizeAudition,
    encodeWAV, extractLiveVisuals, computeIRSpectrogram
  };
})();

export const OPENAIR_PRESETS = [
  {
    id: 'oa-hamilton-mausoleum',
    name: 'Hamilton Mausoleum',
    irUrl: 'irs/hamilton-mausoleum.wav',
    rt60Low: 11.2, rt60Mid: 9.8, rt60High: 5.5,
    predelayMs: 42, density: 0.99, erGain: 0.45,
    tapsMs: [38, 72, 118, 174],
    dims: { l: 21.0, w: 21.0, h: 36.0 },
    spaceType: 'indoor', geometry: 'dome',
    source: 'openair', credit: 'OpenAIR · University of York', license: 'CC BY 4.0',
    sourceUrl: 'https://openair.hosted.york.ac.uk/?page_id=503',
    provenance: 'Measured ORTF Stereo · OpenAIR (CC BY) · Famous Stone Rotunda',
    seed: 1001
  },
  {
    id: 'oa-york-minster',
    name: 'York Minster',
    irUrl: 'irs/york-minster.wav',
    rt60Low: 8.6, rt60Mid: 7.4, rt60High: 4.1,
    predelayMs: 48, density: 0.99, erGain: 0.44,
    tapsMs: [44, 82, 128, 186],
    dims: { l: 75.0, w: 32.0, h: 30.0 },
    spaceType: 'indoor', geometry: 'vault',
    source: 'openair', credit: 'OpenAIR · University of York', license: 'CC BY 4.0',
    sourceUrl: 'https://openair.hosted.york.ac.uk/?page_id=673',
    provenance: 'Measured ORTF Stereo · OpenAIR (CC BY) · Gothic Cathedral Nave',
    seed: 1002
  },
  {
    id: 'oa-st-pauls-cathedral',
    name: "St. Paul's Cathedral",
    irUrl: 'irs/st-pauls-cathedral.wav',
    rt60Low: 10.4, rt60Mid: 9.1, rt60High: 4.8,
    predelayMs: 54, density: 0.99, erGain: 0.46,
    tapsMs: [48, 88, 140, 210],
    dims: { l: 78.0, w: 38.0, h: 68.0 },
    spaceType: 'indoor', geometry: 'dome',
    source: 'openair', credit: 'OpenAIR · University of York', license: 'CC BY 4.0',
    sourceUrl: 'https://openair.hosted.york.ac.uk/?page_id=568',
    provenance: 'Measured Mono IR · OpenAIR (CC BY) · Dome to Nave Average',
    seed: 1003
  },
  {
    id: 'oa-elveden-marble-hall',
    name: 'Elveden Marble Hall',
    irUrl: 'irs/elveden-marble-hall.wav',
    rt60Low: 4.4, rt60Mid: 3.92, rt60High: 2.3,
    predelayMs: 26, density: 0.97, erGain: 0.54,
    tapsMs: [24, 48, 76, 112],
    dims: { l: 26.0, w: 18.0, h: 20.0 },
    spaceType: 'indoor', geometry: 'dome',
    source: 'openair', credit: 'OpenAIR · University of York', license: 'CC BY 4.0',
    sourceUrl: 'https://openair.hosted.york.ac.uk/?page_id=458',
    provenance: 'Measured Stereo IR · OpenAIR (CC BY) · Indian Marble Atrium',
    seed: 1004
  },
  {
    id: 'oa-lady-chapel-st-albans',
    name: 'St. Albans Lady Chapel',
    irUrl: 'irs/lady-chapel-st-albans.wav',
    rt60Low: 2.4, rt60Mid: 1.93, rt60High: 1.2,
    predelayMs: 18, density: 0.95, erGain: 0.5,
    tapsMs: [18, 34, 54, 78],
    dims: { l: 17.5, w: 7.4, h: 12.2 },
    spaceType: 'indoor', geometry: 'vault',
    source: 'openair', credit: 'OpenAIR · University of York', license: 'CC BY 4.0',
    sourceUrl: 'https://openair.hosted.york.ac.uk/?page_id=525',
    provenance: 'Measured ORTF Stereo · OpenAIR (CC BY) · Medieval Stone Chapel',
    seed: 1005
  },
  {
    id: 'oa-r1-nuclear-reactor',
    name: 'R1 Nuclear Reactor Hall',
    irUrl: 'irs/r1-nuclear-reactor.wav',
    rt60Low: 5.2, rt60Mid: 4.35, rt60High: 2.6,
    predelayMs: 32, density: 0.98, erGain: 0.52,
    tapsMs: [28, 56, 92, 138],
    dims: { l: 25.0, w: 18.0, h: 20.0 },
    spaceType: 'indoor', geometry: 'hall',
    source: 'openair', credit: 'OpenAIR · University of York / KTH', license: 'CC BY 4.0',
    sourceUrl: 'https://openair.hosted.york.ac.uk/?page_id=562',
    provenance: 'Measured ORTF Stereo · OpenAIR (CC BY) · Subterranean Concrete Hall',
    seed: 1006
  },
  {
    id: 'oa-st-marys-abbey',
    name: "St. Mary's Abbey (York)",
    irUrl: 'irs/st-marys-abbey.wav',
    rt60Low: 7.4, rt60Mid: 6.0, rt60High: 3.4,
    predelayMs: 42, density: 0.98, erGain: 0.48,
    tapsMs: [36, 72, 118, 172],
    dims: { l: 64.0, w: 28.0, h: 24.0 },
    spaceType: 'indoor', geometry: 'vault',
    source: 'openair', credit: 'OpenAIR · University of York', license: 'CC BY 4.0',
    sourceUrl: 'https://openair.hosted.york.ac.uk/?page_id=585',
    provenance: 'Measured Stereo IR · OpenAIR (CC BY) · Acoustic Abbey Reconstruction',
    seed: 1007
  },
  {
    id: 'oa-terrys-warehouse',
    name: "Terry's Factory Warehouse",
    irUrl: 'irs/terrys-warehouse.wav',
    rt60Low: 7.2, rt60Mid: 6.0, rt60High: 3.8,
    predelayMs: 28, density: 0.96, erGain: 0.56,
    tapsMs: [24, 52, 86, 128],
    dims: { l: 48.0, w: 26.0, h: 8.5 },
    spaceType: 'indoor', geometry: 'hall',
    source: 'openair', credit: 'OpenAIR · University of York', license: 'CC BY 4.0',
    sourceUrl: 'https://openair.hosted.york.ac.uk/?page_id=612',
    provenance: 'Measured Stereo IR · OpenAIR (CC BY) · Vast Brick & Concrete Warehouse',
    seed: 1008
  },
  {
    id: 'oa-usina-del-arte',
    name: 'Usina del Arte Hall',
    irUrl: 'irs/usina-del-arte.wav',
    rt60Low: 1.9, rt60Mid: 1.68, rt60High: 1.15,
    predelayMs: 20, density: 0.95, erGain: 0.44,
    tapsMs: [18, 34, 52, 74],
    dims: { l: 32.0, w: 22.0, h: 16.0 },
    spaceType: 'indoor', geometry: 'hall',
    source: 'openair', credit: 'OpenAIR · University of York', license: 'CC BY 4.0',
    sourceUrl: 'https://openair.hosted.york.ac.uk/?page_id=655',
    provenance: 'Measured Stereo IR · OpenAIR (CC BY) · Symphony Concert Hall',
    seed: 1009
  },
  {
    id: 'oa-first-baptist-nashville',
    name: 'First Baptist Nashville',
    irUrl: 'irs/first-baptist-nashville.wav',
    rt60Low: 3.1, rt60Mid: 2.72, rt60High: 1.65,
    predelayMs: 24, density: 0.96, erGain: 0.48,
    tapsMs: [22, 42, 68, 98],
    dims: { l: 38.0, w: 24.0, h: 18.0 },
    spaceType: 'indoor', geometry: 'hall',
    source: 'openair', credit: 'OpenAIR · University of York', license: 'CC BY 4.0',
    sourceUrl: 'https://openair.hosted.york.ac.uk/?page_id=413',
    provenance: 'Measured Stereo IR · OpenAIR (CC BY) · Balcony Sanctuary Recording',
    seed: 1010
  },
  {
    id: 'oa-york-sports-centre',
    name: 'York Sports Centre',
    irUrl: 'irs/york-sports-centre.wav',
    rt60Low: 6.1, rt60Mid: 5.51, rt60High: 3.4,
    predelayMs: 26, density: 0.96, erGain: 0.54,
    tapsMs: [22, 46, 76, 114],
    dims: { l: 36.0, w: 28.0, h: 10.0 },
    spaceType: 'indoor', geometry: 'hall',
    source: 'openair', credit: 'OpenAIR · University of York', license: 'CC BY 4.0',
    sourceUrl: 'https://openair.hosted.york.ac.uk/?page_id=576',
    provenance: 'Measured ORTF Stereo · OpenAIR (CC BY) · Large Indoor Arena',
    seed: 1011
  },
  {
    id: 'oa-falkland-tennis-court',
    name: 'Falkland Royal Tennis Court',
    irUrl: 'irs/falkland-tennis-court.wav',
    rt60Low: 2.1, rt60Mid: 1.86, rt60High: 1.25,
    predelayMs: 14, density: 0.92, erGain: 0.56,
    tapsMs: [14, 28, 46, 68],
    dims: { l: 31.0, w: 10.0, h: 7.5 },
    spaceType: 'indoor', geometry: 'hall',
    source: 'openair', credit: 'OpenAIR · University of York', license: 'CC BY 4.0',
    sourceUrl: 'https://openair.hosted.york.ac.uk/?page_id=476',
    provenance: 'Measured ORTF Stereo · OpenAIR (CC BY) · 1539 Historic Stone Court',
    seed: 1012
  },
  {
    id: 'oa-tyndall-bruce-monument',
    name: 'Tyndall Bruce Monument',
    irUrl: 'irs/tyndall-bruce-monument.wav',
    rt60Low: 1.8, rt60Mid: 1.52, rt60High: 0.95,
    predelayMs: 10, density: 0.9, erGain: 0.62,
    tapsMs: [10, 22, 36, 54],
    dims: { l: 5.5, w: 5.5, h: 6.2 },
    spaceType: 'indoor', geometry: 'dome',
    source: 'openair', credit: 'OpenAIR · University of York', license: 'CC BY 4.0',
    sourceUrl: 'https://openair.hosted.york.ac.uk/?page_id=622',
    provenance: 'Measured ORTF Stereo · OpenAIR (CC BY) · Circular Stone Rotunda',
    seed: 1013
  },
  {
    id: 'oa-falkland-dungeon',
    name: 'Falkland Bottle Dungeon',
    irUrl: 'irs/falkland-dungeon.wav',
    rt60Low: 2.0, rt60Mid: 1.71, rt60High: 0.98,
    predelayMs: 8, density: 0.94, erGain: 0.62,
    tapsMs: [8, 18, 30, 44],
    dims: { l: 4.5, w: 4.5, h: 5.0 },
    spaceType: 'indoor', geometry: 'cave',
    source: 'openair', credit: 'OpenAIR · University of York', license: 'CC BY 4.0',
    sourceUrl: 'https://openair.hosted.york.ac.uk/?page_id=471',
    provenance: 'Measured B-Format → Stereo · OpenAIR (CC BY) · Stone Dungeon Chamber',
    seed: 1014
  },
  {
    id: 'oa-newgrange-tomb',
    name: 'Newgrange Passage Tomb',
    irUrl: 'irs/newgrange-tomb.wav',
    rt60Low: 0.35, rt60Mid: 0.2, rt60High: 0.14,
    predelayMs: 4, density: 0.85, erGain: 0.56,
    tapsMs: [4, 9, 16, 24],
    dims: { l: 6.5, w: 5.2, h: 6.0 },
    spaceType: 'indoor', geometry: 'cave',
    source: 'openair', credit: 'OpenAIR · University of York', license: 'CC BY 4.0',
    sourceUrl: 'https://openair.hosted.york.ac.uk/?page_id=549',
    provenance: 'Measured B-Format → Stereo · OpenAIR (CC BY) · 3200 BC Neolithic Cairn',
    seed: 1015
  },
  {
    id: 'oa-maes-howe',
    name: 'Maes Howe Cairn',
    irUrl: 'irs/maes-howe.wav',
    rt60Low: 0.58, rt60Mid: 0.48, rt60High: 0.32,
    predelayMs: 5, density: 0.88, erGain: 0.54,
    tapsMs: [5, 11, 19, 28],
    dims: { l: 4.7, w: 4.7, h: 3.8 },
    spaceType: 'indoor', geometry: 'cave',
    source: 'openair', credit: 'OpenAIR · University of York', license: 'CC BY 4.0',
    sourceUrl: 'https://openair.hosted.york.ac.uk/?page_id=541',
    provenance: 'Measured ORTF Stereo · OpenAIR (CC BY) · Orkney Chambered Cairn',
    seed: 1016
  },
  {
    id: 'oa-hoffmann-lime-kiln',
    name: 'Hoffmann Lime Kiln',
    irUrl: 'irs/hoffmann-lime-kiln.wav',
    rt60Low: 1.05, rt60Mid: 0.88, rt60High: 0.58,
    predelayMs: 9, density: 0.9, erGain: 0.58,
    tapsMs: [8, 17, 29, 44],
    dims: { l: 38.0, w: 4.2, h: 3.0 },
    spaceType: 'indoor', geometry: 'vault',
    source: 'openair', credit: 'OpenAIR · University of York', license: 'CC BY 4.0',
    sourceUrl: 'https://openair.hosted.york.ac.uk/?page_id=511',
    provenance: 'Measured B-Format → Stereo · OpenAIR (CC BY) · Brick Tunnel Vault',
    seed: 1017
  },
  {
    id: 'oa-innocent-railway-tunnel',
    name: 'Innocent Railway Tunnel',
    irUrl: 'irs/innocent-railway-tunnel.wav',
    rt60Low: 1.38, rt60Mid: 1.18, rt60High: 0.82,
    predelayMs: 12, density: 0.92, erGain: 0.64,
    tapsMs: [10, 22, 38, 56],
    dims: { l: 55.0, w: 4.8, h: 4.5 },
    spaceType: 'indoor', geometry: 'vault',
    source: 'openair', credit: 'OpenAIR · University of York', license: 'CC BY 4.0',
    sourceUrl: 'https://openair.hosted.york.ac.uk/?page_id=518',
    provenance: 'Measured Mono IR · OpenAIR (CC BY) · Curved Edinburgh Brick Bore',
    seed: 1018
  },
  {
    id: 'oa-gill-heads-mine',
    name: 'Gill Heads Mine',
    irUrl: 'irs/gill-heads-mine.wav',
    rt60Low: 0.36, rt60Mid: 0.27, rt60High: 0.2,
    predelayMs: 6, density: 0.82, erGain: 0.52,
    tapsMs: [6, 13, 22, 34],
    dims: { l: 18.0, w: 3.5, h: 3.2 },
    spaceType: 'indoor', geometry: 'cave',
    source: 'openair', credit: 'OpenAIR · University of York', license: 'CC BY 4.0',
    sourceUrl: 'https://openair.hosted.york.ac.uk/?page_id=485',
    provenance: 'Measured Mono IR · OpenAIR (CC BY) · Underground Limestone Mine',
    seed: 1019
  },
  {
    id: 'oa-york-stairwell',
    name: 'University Stairwell',
    irUrl: 'irs/york-stairwell.wav',
    rt60Low: 0.96, rt60Mid: 0.84, rt60High: 0.64,
    predelayMs: 6, density: 0.9, erGain: 0.6,
    tapsMs: [6, 12, 20, 31],
    dims: { l: 5.0, w: 3.4, h: 12.0 },
    spaceType: 'indoor', geometry: 'room',
    source: 'openair', credit: 'OpenAIR · University of York', license: 'CC BY 4.0',
    sourceUrl: 'https://openair.hosted.york.ac.uk/?page_id=579',
    provenance: 'Measured ORTF Stereo · OpenAIR (CC BY) · Real Concrete Stairwell',
    seed: 1020
  },
  {
    id: 'oa-trollers-gill',
    name: "Troller's Gill Gorge",
    irUrl: 'irs/trollers-gill.wav',
    rt60Low: 0.2, rt60Mid: 0.12, rt60High: 0.09,
    predelayMs: 14, density: 0.45, erGain: 0.42,
    tapsMs: [18, 42, 78, 120],
    dims: { l: 40.0, w: 16.0, h: 18.0 },
    spaceType: 'outdoor', geometry: 'canyon',
    source: 'openair', credit: 'OpenAIR · University of York', license: 'CC BY 4.0',
    sourceUrl: 'https://openair.hosted.york.ac.uk/?page_id=618',
    provenance: 'Measured Mono IR · OpenAIR (CC BY) · Yorkshire Limestone Gorge',
    seed: 1021
  },
  {
    id: 'oa-koli-park-summer',
    name: 'Koli Forest (Summer)',
    irUrl: 'irs/koli-park-summer.wav',
    rt60Low: 0.28, rt60Mid: 0.22, rt60High: 0.16,
    predelayMs: 18, density: 0.35, erGain: 0.32,
    tapsMs: [22, 48, 86, 134],
    dims: { l: 50.0, w: 50.0, h: 25.0 },
    spaceType: 'outdoor', geometry: 'monolith',
    source: 'openair', credit: 'OpenAIR · University of York', license: 'CC BY 4.0',
    sourceUrl: 'https://openair.hosted.york.ac.uk/?page_id=529',
    provenance: 'Measured Mono IR · OpenAIR (CC BY) · Finnish National Park Forest',
    seed: 1022
  },
  {
    id: 'oa-koli-park-winter',
    name: 'Koli Forest (Winter Snow)',
    irUrl: 'irs/koli-park-winter.wav',
    rt60Low: 0.18, rt60Mid: 0.12, rt60High: 0.08,
    predelayMs: 16, density: 0.25, erGain: 0.24,
    tapsMs: [20, 44, 78, 120],
    dims: { l: 50.0, w: 50.0, h: 25.0 },
    spaceType: 'outdoor', geometry: 'monolith',
    source: 'openair', credit: 'OpenAIR · University of York', license: 'CC BY 4.0',
    sourceUrl: 'https://openair.hosted.york.ac.uk/?page_id=535',
    provenance: 'Measured Mono IR · OpenAIR (CC BY) · Snow-Damped Winter Woodland',
    seed: 1023
  },
  {
    id: 'oa-air-museum-hangar',
    name: 'Yorkshire Air Museum Hangar',
    irUrl: 'irs/air-museum-hangar.wav',
    rt60Low: 4.6, rt60Mid: 4.07, rt60High: 2.5,
    predelayMs: 28, density: 0.97, erGain: 0.56,
    tapsMs: [24, 52, 86, 128],
    dims: { l: 52.0, w: 30.0, h: 14.0 },
    spaceType: 'indoor', geometry: 'hall',
    source: 'openair', credit: 'OpenAIR · University of York', license: 'CC BY 4.0',
    sourceUrl: 'https://openair.hosted.york.ac.uk/',
    provenance: 'Measured B-Format → Stereo · OpenAIR (CC BY) · Vast Steel Aircraft Hangar',
    seed: 1024
  },
  {
    id: 'oa-cliffords-tower',
    name: "Clifford's Tower (York)",
    irUrl: 'irs/cliffords-tower.wav',
    rt60Low: 2.6, rt60Mid: 2.29, rt60High: 1.4,
    predelayMs: 16, density: 0.9, erGain: 0.58,
    tapsMs: [14, 30, 48, 72],
    dims: { l: 18.0, w: 18.0, h: 12.0 },
    spaceType: 'indoor', geometry: 'dome',
    source: 'openair', credit: 'OpenAIR · University of York', license: 'CC BY 4.0',
    sourceUrl: 'https://openair.hosted.york.ac.uk/',
    provenance: 'Measured B-Format → Stereo · OpenAIR (CC BY) · 13th-Century Stone Castle Keep',
    seed: 1025
  },
  {
    id: 'oa-jack-lyons-hall',
    name: 'Jack Lyons Concert Hall',
    irUrl: 'irs/jack-lyons-hall.wav',
    rt60Low: 2.0, rt60Mid: 1.8, rt60High: 1.25,
    predelayMs: 18, density: 0.95, erGain: 0.46,
    tapsMs: [16, 32, 50, 72],
    dims: { l: 28.0, w: 16.0, h: 11.0 },
    spaceType: 'indoor', geometry: 'hall',
    source: 'openair', credit: 'OpenAIR · University of York', license: 'CC BY 4.0',
    sourceUrl: 'https://openair.hosted.york.ac.uk/',
    provenance: 'Measured B-Format → Stereo · OpenAIR (CC BY) · Timber Recital Hall',
    seed: 1026
  },
  {
    id: 'oa-central-hall-york',
    name: 'Central Hall (York)',
    irUrl: 'irs/central-hall-york.wav',
    rt60Low: 1.25, rt60Mid: 1.09, rt60High: 0.78,
    predelayMs: 14, density: 0.92, erGain: 0.44,
    tapsMs: [14, 28, 44, 64],
    dims: { l: 34.0, w: 28.0, h: 14.0 },
    spaceType: 'indoor', geometry: 'hall',
    source: 'openair', credit: 'OpenAIR · University of York', license: 'CC BY 4.0',
    sourceUrl: 'https://openair.hosted.york.ac.uk/',
    provenance: 'Measured B-Format → Stereo · OpenAIR (CC BY) · Grand Assembly Auditorium',
    seed: 1027
  },
  {
    id: 'oa-rymer-auditorium',
    name: 'Rymer Auditorium',
    irUrl: 'irs/rymer-auditorium.wav',
    rt60Low: 0.42, rt60Mid: 0.32, rt60High: 0.24,
    predelayMs: 6, density: 0.88, erGain: 0.38,
    tapsMs: [6, 12, 20, 30],
    dims: { l: 14.0, w: 11.0, h: 7.5 },
    spaceType: 'indoor', geometry: 'hall',
    source: 'openair', credit: 'OpenAIR · University of York', license: 'CC BY 4.0',
    sourceUrl: 'https://openair.hosted.york.ac.uk/',
    provenance: 'Measured B-Format → Stereo · OpenAIR (CC BY) · Intimate Treated Auditorium',
    seed: 1028
  },
  {
    id: 'oa-dixon-theatre',
    name: 'Dixon Studio Theatre',
    irUrl: 'irs/dixon-theatre.wav',
    rt60Low: 1.2, rt60Mid: 1.05, rt60High: 0.72,
    predelayMs: 12, density: 0.9, erGain: 0.46,
    tapsMs: [12, 24, 38, 56],
    dims: { l: 15.0, w: 12.0, h: 8.0 },
    spaceType: 'indoor', geometry: 'room',
    source: 'openair', credit: 'OpenAIR · University of York', license: 'CC BY 4.0',
    sourceUrl: 'https://openair.hosted.york.ac.uk/',
    provenance: 'Measured B-Format → Stereo · OpenAIR (CC BY) · Black-Box Studio Theatre',
    seed: 1029
  },
  {
    id: 'oa-ron-cooke-hub',
    name: 'Ron Cooke Hub Atrium',
    irUrl: 'irs/ron-cooke-hub.wav',
    rt60Low: 1.75, rt60Mid: 1.5, rt60High: 1.05,
    predelayMs: 14, density: 0.92, erGain: 0.5,
    tapsMs: [14, 28, 44, 66],
    dims: { l: 38.0, w: 22.0, h: 14.0 },
    spaceType: 'indoor', geometry: 'hall',
    source: 'openair', credit: 'OpenAIR · University of York', license: 'CC BY 4.0',
    sourceUrl: 'https://openair.hosted.york.ac.uk/',
    provenance: 'Measured B-Format → Stereo · OpenAIR (CC BY) · Modern Glass Atrium',
    seed: 1030
  },
  {
    id: 'oa-york-guildhall',
    name: 'York Guildhall Chamber',
    irUrl: 'irs/york-guildhall.wav',
    rt60Low: 1.05, rt60Mid: 0.89, rt60High: 0.62,
    predelayMs: 10, density: 0.9, erGain: 0.46,
    tapsMs: [10, 20, 32, 48],
    dims: { l: 16.0, w: 9.5, h: 7.0 },
    spaceType: 'indoor', geometry: 'room',
    source: 'openair', credit: 'OpenAIR · University of York', license: 'CC BY 4.0',
    sourceUrl: 'https://openair.hosted.york.ac.uk/',
    provenance: 'Measured B-Format → Stereo · OpenAIR (CC BY) · Historic Oak Council Chamber',
    seed: 1031
  },
  {
    id: 'oa-terrys-typing-room',
    name: "Terry's Typing Room",
    irUrl: 'irs/terrys-typing-room.wav',
    rt60Low: 2.35, rt60Mid: 2.06, rt60High: 1.38,
    predelayMs: 16, density: 0.94, erGain: 0.54,
    tapsMs: [14, 28, 46, 68],
    dims: { l: 22.0, w: 12.0, h: 4.5 },
    spaceType: 'indoor', geometry: 'room',
    source: 'openair', credit: 'OpenAIR · University of York', license: 'CC BY 4.0',
    sourceUrl: 'https://openair.hosted.york.ac.uk/',
    provenance: 'Measured ORTF Stereo · OpenAIR (CC BY) · Vintage Brick Factory Room',
    seed: 1032
  },
  {
    id: 'oa-spring-lane-atrium',
    name: 'Spring Lane Atrium',
    irUrl: 'irs/spring-lane-atrium.wav',
    rt60Low: 1.5, rt60Mid: 1.29, rt60High: 0.9,
    predelayMs: 12, density: 0.91, erGain: 0.48,
    tapsMs: [12, 24, 38, 56],
    dims: { l: 24.0, w: 14.0, h: 11.0 },
    spaceType: 'indoor', geometry: 'hall',
    source: 'openair', credit: 'OpenAIR · University of York', license: 'CC BY 4.0',
    sourceUrl: 'https://openair.hosted.york.ac.uk/',
    provenance: 'Measured Stereo IR · OpenAIR (CC BY) · Contemporary Timber & Glass Atrium',
    seed: 1033
  },
  {
    id: 'oa-st-andrews-church',
    name: "St. Andrew's Church",
    irUrl: 'irs/st-andrews-church.wav',
    rt60Low: 1.55, rt60Mid: 1.34, rt60High: 0.88,
    predelayMs: 14, density: 0.93, erGain: 0.5,
    tapsMs: [14, 26, 42, 62],
    dims: { l: 22.0, w: 12.0, h: 10.0 },
    spaceType: 'indoor', geometry: 'vault',
    source: 'openair', credit: 'OpenAIR · University of York', license: 'CC BY 4.0',
    sourceUrl: 'https://openair.hosted.york.ac.uk/',
    provenance: 'Measured ORTF Stereo · OpenAIR (CC BY) · Historic Stone Parish Church',
    seed: 1034
  },
  {
    id: 'oa-st-georges-church',
    name: "St. George's Episcopal",
    irUrl: 'irs/st-georges-church.wav',
    rt60Low: 2.1, rt60Mid: 1.84, rt60High: 1.2,
    predelayMs: 18, density: 0.94, erGain: 0.48,
    tapsMs: [16, 32, 50, 74],
    dims: { l: 28.0, w: 16.0, h: 13.0 },
    spaceType: 'indoor', geometry: 'vault',
    source: 'openair', credit: 'OpenAIR · University of York', license: 'CC BY 4.0',
    sourceUrl: 'https://openair.hosted.york.ac.uk/',
    provenance: 'Measured Stereo IR · OpenAIR (CC BY) · Warm Nave Acoustics',
    seed: 1035
  },
  {
    id: 'oa-st-patricks-patrington',
    name: "St. Patrick's (Patrington)",
    irUrl: 'irs/st-patricks-patrington.wav',
    rt60Low: 1.95, rt60Mid: 1.68, rt60High: 1.1,
    predelayMs: 20, density: 0.95, erGain: 0.48,
    tapsMs: [18, 34, 54, 78],
    dims: { l: 42.0, w: 18.0, h: 16.0 },
    spaceType: 'indoor', geometry: 'vault',
    source: 'openair', credit: 'OpenAIR · University of York', license: 'CC BY 4.0',
    sourceUrl: 'https://openair.hosted.york.ac.uk/',
    provenance: 'Measured ORTF Stereo · OpenAIR (CC BY) · Gothic Stone Parish Nave',
    seed: 1036
  },
  {
    id: 'oa-saint-lawrence-belgium',
    name: 'St. Lawrence (Belgium)',
    irUrl: 'irs/saint-lawrence-belgium.wav',
    rt60Low: 1.5, rt60Mid: 1.32, rt60High: 0.85,
    predelayMs: 14, density: 0.92, erGain: 0.48,
    tapsMs: [12, 24, 40, 60],
    dims: { l: 24.0, w: 12.0, h: 10.5 },
    spaceType: 'indoor', geometry: 'vault',
    source: 'openair', credit: 'OpenAIR · University of York', license: 'CC BY 4.0',
    sourceUrl: 'https://openair.hosted.york.ac.uk/',
    provenance: 'Measured Stereo IR · OpenAIR (CC BY) · Molenbeek-Wersbeek Stone Church',
    seed: 1037
  },
  {
    id: 'oa-spokane-womans-club',
    name: "Spokane Woman's Club",
    irUrl: 'irs/spokane-womans-club.wav',
    rt60Low: 2.55, rt60Mid: 2.22, rt60High: 1.42,
    predelayMs: 18, density: 0.94, erGain: 0.48,
    tapsMs: [16, 32, 52, 76],
    dims: { l: 26.0, w: 16.0, h: 10.0 },
    spaceType: 'indoor', geometry: 'hall',
    source: 'openair', credit: 'OpenAIR · University of York', license: 'CC BY 4.0',
    sourceUrl: 'https://openair.hosted.york.ac.uk/',
    provenance: 'Measured Stereo IR · OpenAIR (CC BY) · Classic Timber Ballroom',
    seed: 1038
  },
  {
    id: 'oa-alcuin-college',
    name: 'Alcuin College Room',
    irUrl: 'irs/alcuin-college.wav',
    rt60Low: 1.8, rt60Mid: 1.59, rt60High: 1.05,
    predelayMs: 10, density: 0.9, erGain: 0.5,
    tapsMs: [10, 20, 32, 48],
    dims: { l: 10.5, w: 7.2, h: 3.4 },
    spaceType: 'indoor', geometry: 'room',
    source: 'openair', credit: 'OpenAIR · University of York', license: 'CC BY 4.0',
    sourceUrl: 'https://openair.hosted.york.ac.uk/',
    provenance: 'Measured B-Format → Stereo · OpenAIR (CC BY) · University Seminar Room',
    seed: 1039
  },
  {
    id: 'oa-slinky-spring',
    name: 'Slinky Spring (FX)',
    irUrl: 'irs/slinky-spring.wav',
    rt60Low: 8.5, rt60Mid: 6.0, rt60High: 3.2,
    predelayMs: 4, density: 0.95, erGain: 0.72,
    tapsMs: [18, 42, 78, 128],
    dims: { l: 2.0, w: 1.0, h: 1.0 },
    spaceType: 'indoor', geometry: 'room',
    source: 'openair', credit: 'OpenAIR · University of York', license: 'CC BY 4.0',
    sourceUrl: 'https://openair.hosted.york.ac.uk/',
    provenance: 'Measured Mono IR · OpenAIR (CC BY) · Experimental Metal Spring Tail',
    seed: 1040
  },
  // ── MIT Impulse Response Survey (Traer & McDermott, PNAS 2016 · CC BY 4.0) ──
  {
    id: 'mit-south-station',
    name: 'Boston South Station',
    irUrl: 'irs/mit-south-station.wav',
    rt60Low: 4.1, rt60Mid: 3.73, rt60High: 2.2,
    predelayMs: 24, density: 0.94, erGain: 0.52,
    tapsMs: [20, 44, 72, 110],
    dims: { l: 60.0, w: 28.0, h: 16.0 },
    spaceType: 'indoor', geometry: 'hall',
    source: 'mit', credit: 'MIT IR Survey (Traer & McDermott)', license: 'CC BY 4.0',
    sourceUrl: 'https://mcdermottlab.mit.edu/Reverb/IR_Survey.html',
    provenance: 'Measured Mono IR · MIT IR Survey (CC BY 4.0) · Grand Concourse',
    seed: 2001
  },
  {
    id: 'mit-park-st-subway',
    name: 'Park St Subway Station',
    irUrl: 'irs/mit-park-st-subway.wav',
    rt60Low: 1.8, rt60Mid: 1.48, rt60High: 0.98,
    predelayMs: 12, density: 0.9, erGain: 0.62,
    tapsMs: [10, 22, 38, 56],
    dims: { l: 42.0, w: 12.0, h: 4.8 },
    spaceType: 'indoor', geometry: 'vault',
    source: 'mit', credit: 'MIT IR Survey (Traer & McDermott)', license: 'CC BY 4.0',
    sourceUrl: 'https://mcdermottlab.mit.edu/Reverb/IR_Survey.html',
    provenance: 'Measured Mono IR · MIT IR Survey (CC BY 4.0) · Boston T Platform',
    seed: 2002
  },
  {
    id: 'mit-red-line-train',
    name: 'Boston T Red Line Train',
    irUrl: 'irs/mit-red-line-train.wav',
    rt60Low: 4.8, rt60Mid: 4.45, rt60High: 2.6,
    predelayMs: 8, density: 0.88, erGain: 0.56,
    tapsMs: [8, 16, 28, 42],
    dims: { l: 21.0, w: 3.1, h: 2.4 },
    spaceType: 'indoor', geometry: 'corridor',
    source: 'mit', credit: 'MIT IR Survey (Traer & McDermott)', license: 'CC BY 4.0',
    sourceUrl: 'https://mcdermottlab.mit.edu/Reverb/IR_Survey.html',
    provenance: 'Measured Mono IR · MIT IR Survey (CC BY 4.0) · Transit Car Interior',
    seed: 2003
  },
  {
    id: 'mit-mall-food-court',
    name: 'Mall Food Court',
    irUrl: 'irs/mit-mall-food-court.wav',
    rt60Low: 1.55, rt60Mid: 1.34, rt60High: 0.88,
    predelayMs: 14, density: 0.92, erGain: 0.48,
    tapsMs: [12, 26, 44, 68],
    dims: { l: 38.0, w: 26.0, h: 8.5 },
    spaceType: 'indoor', geometry: 'hall',
    source: 'mit', credit: 'MIT IR Survey (Traer & McDermott)', license: 'CC BY 4.0',
    sourceUrl: 'https://mcdermottlab.mit.edu/Reverb/IR_Survey.html',
    provenance: 'Measured Mono IR · MIT IR Survey (CC BY 4.0) · Burlington Mall',
    seed: 2004
  },
  {
    id: 'mit-gymnasium',
    name: 'MIT Gymnasium',
    irUrl: 'irs/mit-gymnasium.wav',
    rt60Low: 1.6, rt60Mid: 1.38, rt60High: 0.86,
    predelayMs: 14, density: 0.93, erGain: 0.54,
    tapsMs: [14, 28, 46, 68],
    dims: { l: 28.0, w: 16.0, h: 8.0 },
    spaceType: 'indoor', geometry: 'hall',
    source: 'mit', credit: 'MIT IR Survey (Traer & McDermott)', license: 'CC BY 4.0',
    sourceUrl: 'https://mcdermottlab.mit.edu/Reverb/IR_Survey.html',
    provenance: 'Measured Mono IR · MIT IR Survey (CC BY 4.0) · Hardwood Gym Hall',
    seed: 2005
  },
  {
    id: 'mit-garage',
    name: 'Suburban Garage',
    irUrl: 'irs/mit-garage.wav',
    rt60Low: 1.18, rt60Mid: 1.01, rt60High: 0.68,
    predelayMs: 7, density: 0.88, erGain: 0.6,
    tapsMs: [6, 13, 22, 34],
    dims: { l: 6.2, w: 5.8, h: 2.8 },
    spaceType: 'indoor', geometry: 'room',
    source: 'mit', credit: 'MIT IR Survey (Traer & McDermott)', license: 'CC BY 4.0',
    sourceUrl: 'https://mcdermottlab.mit.edu/Reverb/IR_Survey.html',
    provenance: 'Measured Mono IR · MIT IR Survey (CC BY 4.0) · Concrete Residential Garage',
    seed: 2006
  },
  {
    id: 'mit-swimming-pool',
    name: 'Indoor Swimming Pool',
    irUrl: 'irs/mit-swimming-pool.wav',
    rt60Low: 0.52, rt60Mid: 0.4, rt60High: 0.34,
    predelayMs: 8, density: 0.9, erGain: 0.58,
    tapsMs: [8, 16, 26, 40],
    dims: { l: 25.0, w: 14.0, h: 6.5 },
    spaceType: 'indoor', geometry: 'hall',
    source: 'mit', credit: 'MIT IR Survey (Traer & McDermott)', license: 'CC BY 4.0',
    sourceUrl: 'https://mcdermottlab.mit.edu/Reverb/IR_Survey.html',
    provenance: 'Measured Mono IR · MIT IR Survey (CC BY 4.0) · Tiled Pool Natatorium',
    seed: 2007
  },
  {
    id: 'mit-coffee-shop',
    name: 'Neighborhood Coffee Shop',
    irUrl: 'irs/mit-coffee-shop.wav',
    rt60Low: 0.6, rt60Mid: 0.51, rt60High: 0.35,
    predelayMs: 6, density: 0.85, erGain: 0.46,
    tapsMs: [6, 12, 20, 30],
    dims: { l: 11.0, w: 7.0, h: 3.5 },
    spaceType: 'indoor', geometry: 'room',
    source: 'mit', credit: 'MIT IR Survey (Traer & McDermott)', license: 'CC BY 4.0',
    sourceUrl: 'https://mcdermottlab.mit.edu/Reverb/IR_Survey.html',
    provenance: 'Measured Mono IR · MIT IR Survey (CC BY 4.0) · Cafe Room Tone',
    seed: 2008
  },
  {
    id: 'mit-tiled-bathroom',
    name: 'Small Tiled Bathroom',
    irUrl: 'irs/mit-tiled-bathroom.wav',
    rt60Low: 0.42, rt60Mid: 0.36, rt60High: 0.32,
    predelayMs: 3, density: 0.92, erGain: 0.64,
    tapsMs: [3, 6, 10, 15],
    dims: { l: 2.5, w: 2.0, h: 2.5 },
    spaceType: 'indoor', geometry: 'room',
    source: 'mit', credit: 'MIT IR Survey (Traer & McDermott)', license: 'CC BY 4.0',
    sourceUrl: 'https://mcdermottlab.mit.edu/Reverb/IR_Survey.html',
    provenance: 'Measured Mono IR · MIT IR Survey (CC BY 4.0) · Real Ceramic Tile Room',
    seed: 2009
  },
  {
    id: 'mit-school-stairwell',
    name: 'School Stairwell',
    irUrl: 'irs/mit-school-stairwell.wav',
    rt60Low: 0.45, rt60Mid: 0.35, rt60High: 0.28,
    predelayMs: 5, density: 0.88, erGain: 0.56,
    tapsMs: [5, 10, 18, 28],
    dims: { l: 4.8, w: 3.2, h: 8.5 },
    spaceType: 'indoor', geometry: 'room',
    source: 'mit', credit: 'MIT IR Survey (Traer & McDermott)', license: 'CC BY 4.0',
    sourceUrl: 'https://mcdermottlab.mit.edu/Reverb/IR_Survey.html',
    provenance: 'Measured Mono IR · MIT IR Survey (CC BY 4.0) · Concrete Stairway',
    seed: 2010
  },
  {
    id: 'mit-movie-theater',
    name: 'Movie Theater',
    irUrl: 'irs/mit-movie-theater.wav',
    rt60Low: 0.4, rt60Mid: 0.32, rt60High: 0.22,
    predelayMs: 8, density: 0.86, erGain: 0.38,
    tapsMs: [8, 16, 26, 38],
    dims: { l: 18.0, w: 12.0, h: 7.5 },
    spaceType: 'indoor', geometry: 'hall',
    source: 'mit', credit: 'MIT IR Survey (Traer & McDermott)', license: 'CC BY 4.0',
    sourceUrl: 'https://mcdermottlab.mit.edu/Reverb/IR_Survey.html',
    provenance: 'Measured Mono IR · MIT IR Survey (CC BY 4.0) · Plush Cinema Seating',
    seed: 2011
  },
  {
    id: 'mit-living-room',
    name: 'Large Living Room',
    irUrl: 'irs/mit-living-room.wav',
    rt60Low: 0.38, rt60Mid: 0.31, rt60High: 0.22,
    predelayMs: 5, density: 0.84, erGain: 0.4,
    tapsMs: [5, 10, 17, 25],
    dims: { l: 6.2, w: 4.8, h: 2.7 },
    spaceType: 'indoor', geometry: 'room',
    source: 'mit', credit: 'MIT IR Survey (Traer & McDermott)', license: 'CC BY 4.0',
    sourceUrl: 'https://mcdermottlab.mit.edu/Reverb/IR_Survey.html',
    provenance: 'Measured Mono IR · MIT IR Survey (CC BY 4.0) · Furnished Home Room',
    seed: 2012
  },
  {
    id: 'mit-home-kitchen',
    name: 'Home Kitchen',
    irUrl: 'irs/mit-home-kitchen.wav',
    rt60Low: 0.34, rt60Mid: 0.28, rt60High: 0.22,
    predelayMs: 4, density: 0.84, erGain: 0.44,
    tapsMs: [4, 8, 14, 21],
    dims: { l: 4.5, w: 3.6, h: 2.5 },
    spaceType: 'indoor', geometry: 'room',
    source: 'mit', credit: 'MIT IR Survey (Traer & McDermott)', license: 'CC BY 4.0',
    sourceUrl: 'https://mcdermottlab.mit.edu/Reverb/IR_Survey.html',
    provenance: 'Measured Mono IR · MIT IR Survey (CC BY 4.0) · Hard-Surface Kitchen',
    seed: 2013
  },
  {
    id: 'mit-wine-bar',
    name: 'Wine Bar',
    irUrl: 'irs/mit-wine-bar.wav',
    rt60Low: 0.35, rt60Mid: 0.28, rt60High: 0.2,
    predelayMs: 5, density: 0.84, erGain: 0.42,
    tapsMs: [5, 10, 17, 26],
    dims: { l: 9.0, w: 5.5, h: 3.2 },
    spaceType: 'indoor', geometry: 'room',
    source: 'mit', credit: 'MIT IR Survey (Traer & McDermott)', license: 'CC BY 4.0',
    sourceUrl: 'https://mcdermottlab.mit.edu/Reverb/IR_Survey.html',
    provenance: 'Measured Mono IR · MIT IR Survey (CC BY 4.0) · Intimate Bar Interior',
    seed: 2014
  },
  {
    id: 'mit-bedroom',
    name: 'Home Bedroom',
    irUrl: 'irs/mit-bedroom.wav',
    rt60Low: 0.32, rt60Mid: 0.27, rt60High: 0.18,
    predelayMs: 3, density: 0.82, erGain: 0.34,
    tapsMs: [3, 7, 12, 18],
    dims: { l: 4.2, w: 3.6, h: 2.5 },
    spaceType: 'indoor', geometry: 'room',
    source: 'mit', credit: 'MIT IR Survey (Traer & McDermott)', license: 'CC BY 4.0',
    sourceUrl: 'https://mcdermottlab.mit.edu/Reverb/IR_Survey.html',
    provenance: 'Measured Mono IR · MIT IR Survey (CC BY 4.0) · Soft Furnished Bedroom',
    seed: 2015
  },
  {
    id: 'mit-car-interior',
    name: 'Car Cabin Interior',
    irUrl: 'irs/mit-car-interior.wav',
    rt60Low: 0.16, rt60Mid: 0.12, rt60High: 0.08,
    predelayMs: 1, density: 0.78, erGain: 0.3,
    tapsMs: [2, 4, 7],
    dims: { l: 2.4, w: 1.5, h: 1.2 },
    spaceType: 'indoor', geometry: 'room',
    source: 'mit', credit: 'MIT IR Survey (Traer & McDermott)', license: 'CC BY 4.0',
    sourceUrl: 'https://mcdermottlab.mit.edu/Reverb/IR_Survey.html',
    provenance: 'Measured Mono IR · MIT IR Survey (CC BY 4.0) · Tight Vehicle Cabin',
    seed: 2016
  },
  {
    id: 'mit-irish-pub',
    name: 'Irish Pub',
    irUrl: 'irs/mit-irish-pub.wav',
    rt60Low: 0.18, rt60Mid: 0.12, rt60High: 0.09,
    predelayMs: 4, density: 0.8, erGain: 0.36,
    tapsMs: [4, 9, 15],
    dims: { l: 10.0, w: 6.5, h: 3.2 },
    spaceType: 'indoor', geometry: 'room',
    source: 'mit', credit: 'MIT IR Survey (Traer & McDermott)', license: 'CC BY 4.0',
    sourceUrl: 'https://mcdermottlab.mit.edu/Reverb/IR_Survey.html',
    provenance: 'Measured Mono IR · MIT IR Survey (CC BY 4.0) · Timber Pub Room',
    seed: 2017
  },
  {
    id: 'mit-brick-office',
    name: 'Brick Loft Office',
    irUrl: 'irs/mit-brick-office.wav',
    rt60Low: 0.18, rt60Mid: 0.12, rt60High: 0.09,
    predelayMs: 4, density: 0.82, erGain: 0.36,
    tapsMs: [4, 9, 16],
    dims: { l: 18.0, w: 12.0, h: 3.8 },
    spaceType: 'indoor', geometry: 'room',
    source: 'mit', credit: 'MIT IR Survey (Traer & McDermott)', license: 'CC BY 4.0',
    sourceUrl: 'https://mcdermottlab.mit.edu/Reverb/IR_Survey.html',
    provenance: 'Measured Mono IR · MIT IR Survey (CC BY 4.0) · Open-Plan Brick Office',
    seed: 2018
  },
  {
    id: 'mit-harvard-bridge',
    name: 'Harvard Bridge (Outdoor)',
    irUrl: 'irs/mit-harvard-bridge.wav',
    rt60Low: 0.16, rt60Mid: 0.12, rt60High: 0.08,
    predelayMs: 6, density: 0.35, erGain: 0.28,
    tapsMs: [8, 18, 32],
    dims: { l: 60.0, w: 18.0, h: 20.0 },
    spaceType: 'outdoor', geometry: 'monolith',
    source: 'mit', credit: 'MIT IR Survey (Traer & McDermott)', license: 'CC BY 4.0',
    sourceUrl: 'https://mcdermottlab.mit.edu/Reverb/IR_Survey.html',
    provenance: 'Measured Mono IR · MIT IR Survey (CC BY 4.0) · Charles River Bridge',
    seed: 2019
  },
  {
    id: 'mit-amphitheater',
    name: 'MIT Brick Amphitheater',
    irUrl: 'irs/mit-amphitheater.wav',
    rt60Low: 0.16, rt60Mid: 0.12, rt60High: 0.08,
    predelayMs: 6, density: 0.4, erGain: 0.32,
    tapsMs: [8, 18, 32],
    dims: { l: 24.0, w: 20.0, h: 8.0 },
    spaceType: 'outdoor', geometry: 'circle',
    source: 'mit', credit: 'MIT IR Survey (Traer & McDermott)', license: 'CC BY 4.0',
    sourceUrl: 'https://mcdermottlab.mit.edu/Reverb/IR_Survey.html',
    provenance: 'Measured Mono IR · MIT IR Survey (CC BY 4.0) · Outdoor Brick Bowl',
    seed: 2020
  },
  {
    id: 'mit-campus-courtyard',
    name: 'MIT Campus Courtyard',
    irUrl: 'irs/mit-campus-courtyard.wav',
    rt60Low: 0.16, rt60Mid: 0.12, rt60High: 0.08,
    predelayMs: 6, density: 0.38, erGain: 0.3,
    tapsMs: [8, 18, 34],
    dims: { l: 32.0, w: 24.0, h: 16.0 },
    spaceType: 'outdoor', geometry: 'monolith',
    source: 'mit', credit: 'MIT IR Survey (Traer & McDermott)', license: 'CC BY 4.0',
    sourceUrl: 'https://mcdermottlab.mit.edu/Reverb/IR_Survey.html',
    provenance: 'Measured Mono IR · MIT IR Survey (CC BY 4.0) · Stone Courtyard',
    seed: 2021
  },
  {
    id: 'mit-skatepark',
    name: 'Outdoor Skatepark',
    irUrl: 'irs/mit-skatepark.wav',
    rt60Low: 0.16, rt60Mid: 0.12, rt60High: 0.08,
    predelayMs: 6, density: 0.35, erGain: 0.3,
    tapsMs: [8, 18, 30],
    dims: { l: 30.0, w: 22.0, h: 12.0 },
    spaceType: 'outdoor', geometry: 'canyon',
    source: 'mit', credit: 'MIT IR Survey (Traer & McDermott)', license: 'CC BY 4.0',
    sourceUrl: 'https://mcdermottlab.mit.edu/Reverb/IR_Survey.html',
    provenance: 'Measured Mono IR · MIT IR Survey (CC BY 4.0) · Concrete Bowl',
    seed: 2022
  },
  // ── RWTH Aachen Impulse Response (AIR) Database v1.4 (MIT License) ──
  {
    id: 'rwth-aula-carolina',
    name: 'Aula Carolina (Aachen)',
    irUrl: 'irs/rwth-aula-carolina.wav',
    rt60Low: 4.1, rt60Mid: 3.51, rt60High: 2.1,
    predelayMs: 28, density: 0.97, erGain: 0.48,
    tapsMs: [24, 48, 78, 118],
    dims: { l: 48.0, w: 20.0, h: 18.0 },
    spaceType: 'indoor', geometry: 'vault',
    source: 'rwth', credit: 'RWTH Aachen AIR Database (Jeub et al.)', license: 'MIT',
    sourceUrl: 'https://www.openslr.org/20/',
    provenance: 'Measured Binaural Stereo · RWTH AIR (MIT) · Historic Church Concert Hall',
    seed: 3001
  },
  {
    id: 'rwth-lecture-hall',
    name: 'Aachen Lecture Hall',
    irUrl: 'irs/rwth-lecture-hall.wav',
    rt60Low: 1.0, rt60Mid: 0.86, rt60High: 0.58,
    predelayMs: 10, density: 0.9, erGain: 0.46,
    tapsMs: [10, 20, 34, 52],
    dims: { l: 16.0, w: 12.0, h: 5.5 },
    spaceType: 'indoor', geometry: 'hall',
    source: 'rwth', credit: 'RWTH Aachen AIR Database (Jeub et al.)', license: 'MIT',
    sourceUrl: 'https://www.openslr.org/20/',
    provenance: 'Measured Binaural Stereo · RWTH AIR (MIT) · University Lecture Room',
    seed: 3002
  },
  {
    id: 'rwth-stairway',
    name: 'Aachen Concrete Stairway',
    irUrl: 'irs/rwth-stairway.wav',
    rt60Low: 0.9, rt60Mid: 0.75, rt60High: 0.52,
    predelayMs: 7, density: 0.9, erGain: 0.56,
    tapsMs: [7, 14, 24, 38],
    dims: { l: 5.2, w: 3.4, h: 10.5 },
    spaceType: 'indoor', geometry: 'room',
    source: 'rwth', credit: 'RWTH Aachen AIR Database (Jeub et al.)', license: 'MIT',
    sourceUrl: 'https://www.openslr.org/20/',
    provenance: 'Measured Binaural Stereo · RWTH AIR (MIT) · Concrete Stairwell',
    seed: 3003
  },
  {
    id: 'rwth-office',
    name: 'Aachen Office',
    irUrl: 'irs/rwth-office.wav',
    rt60Low: 0.62, rt60Mid: 0.53, rt60High: 0.36,
    predelayMs: 5, density: 0.86, erGain: 0.42,
    tapsMs: [5, 11, 18, 28],
    dims: { l: 5.0, w: 4.0, h: 2.8 },
    spaceType: 'indoor', geometry: 'room',
    source: 'rwth', credit: 'RWTH Aachen AIR Database (Jeub et al.)', license: 'MIT',
    sourceUrl: 'https://www.openslr.org/20/',
    provenance: 'Measured Binaural Stereo · RWTH AIR (MIT) · Furnished Office Room',
    seed: 3004
  },
  {
    id: 'rwth-meeting-room',
    name: 'Aachen Meeting Room',
    irUrl: 'irs/rwth-meeting-room.wav',
    rt60Low: 0.35, rt60Mid: 0.29, rt60High: 0.2,
    predelayMs: 4, density: 0.84, erGain: 0.38,
    tapsMs: [4, 9, 15, 22],
    dims: { l: 8.0, w: 5.0, h: 3.1 },
    spaceType: 'indoor', geometry: 'room',
    source: 'rwth', credit: 'RWTH Aachen AIR Database (Jeub et al.)', license: 'MIT',
    sourceUrl: 'https://www.openslr.org/20/',
    provenance: 'Measured Binaural Stereo · RWTH AIR (MIT) · Acoustic Conference Room',
    seed: 3005
  },
  {
    id: 'rwth-studio-booth',
    name: 'Aachen Recording Booth',
    irUrl: 'irs/rwth-studio-booth.wav',
    rt60Low: 0.16, rt60Mid: 0.13, rt60High: 0.09,
    predelayMs: 1, density: 0.78, erGain: 0.26,
    tapsMs: [2, 4, 7],
    dims: { l: 2.2, w: 1.8, h: 2.3 },
    spaceType: 'indoor', geometry: 'room',
    source: 'rwth', credit: 'RWTH Aachen AIR Database (Jeub et al.)', license: 'MIT',
    sourceUrl: 'https://www.openslr.org/20/',
    provenance: 'Measured Binaural Stereo · RWTH AIR (MIT) · Dry Treated Studio Booth',
    seed: 3006
  }
];
