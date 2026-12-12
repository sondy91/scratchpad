"""Original, bundled SVG position references; no third-party media or remote URLs."""
from pathlib import Path
from html import escape

ROOT = Path(__file__).resolve().parents[1] / "public" / "media"
ROOT.mkdir(parents=True, exist_ok=True)
# (head, torso, arms, legs). Positions are deliberately schematic, not anatomical advice.
stand = ((80, 32), "80,50 80,108", ["80,60 58,88 58,119", "80,60 102,88 102,119"], ["80,108 65,141 63,176", "80,108 95,141 97,176"])
squat = ((60, 58), "62,76 94,114", ["65,82 85,93 100,78"], ["94,114 118,140 103,176", "94,114 65,140 53,176"])
hinge = ((127, 64), "112,75 63,101", ["110,78 117,106 121,139"], ["63,101 71,138 66,176", "63,101 91,138 94,176"])
row = ((127, 64), "112,75 63,101", ["110,78 77,73 95,105"], ["63,101 71,138 66,176", "63,101 91,138 94,176"])
overhead = ((80, 45), "80,64 80,112", ["80,70 55,40 55,10", "80,70 105,40 105,10"], ["80,112 65,145 65,176", "80,112 95,145 95,176"])
rack = ((80, 45), "80,64 80,112", ["80,70 50,95 50,60", "80,70 110,95 110,60"], ["80,112 65,145 65,176", "80,112 95,145 95,176"])
seated = ((70, 45), "70,64 70,113", ["70,72 110,78 150,78"], ["70,113 115,121 135,169"])
seated_row = ((70, 45), "70,64 70,113", ["70,72 48,94 93,100"], ["70,113 115,121 135,169"])
lying = ((22, 135), "41,135 98,135", ["47,135 47,95 47,60"], ["98,135 108,95 147,95"])
deadbug = ((22, 135), "41,135 98,135", ["47,135 20,105 3,78"], ["98,135 135,142 175,149", "98,135 108,95 147,95"])
bridge = ((22, 135), "41,135 105,100", ["47,135 75,149 98,151"], ["105,100 143,115 151,167"])
bench_low = ((22, 125), "41,125 98,125", ["47,125 65,149 87,105"], ["98,125 127,140 132,176"])
bench_high = ((22, 125), "41,125 98,125", ["47,125 60,80 60,39"], ["98,125 127,140 132,176"])
split = ((70, 50), "70,69 70,110", ["70,77 55,110 55,135"], ["70,110 112,127 107,176", "70,110 45,153 20,163"])
step = ((90, 30), "90,49 90,101", ["90,60 75,82 75,110"], ["90,101 110,125 110,150", "90,101 60,135 62,176"])
walk = ((80, 32), "80,50 80,108", ["80,60 56,87 48,120", "80,60 106,87 109,117"], ["80,108 51,141 25,176", "80,108 110,141 133,176"])
pallof_start = ((80, 32), "80,50 80,108", ["80,63 105,94 97,72"], stand[3])
pallof_end = ((80, 32), "80,50 80,108", ["80,63 119,66 160,66"], stand[3])
calf = ((80, 22), "80,40 80,98", stand[2], ["80,98 65,131 63,164 76,176", "80,98 104,128 90,143"])

items = {
    "box_squat": ("Box Squat", stand, squat, "bench"),
    "squat": ("Goblet Squat", stand, squat, ""),
    "rdl": ("Romanian Deadlift", stand, hinge, "weights"),
    "deadlift": ("Deadlift", hinge, stand, "weights"),
    "db_bench": ("DB Bench Press", bench_low, bench_high, "bench"),
    "dead_bug": ("Dead Bug", lying, deadbug, "mat"),
    "calf_raise": ("Single-Leg Calf Raise", stand, calf, ""),
    "cable_row": ("Seated Cable Row", seated, seated_row, "cable"),
    "lat_pull": ("Lat Pulldown", overhead, rack, "cable"),
    "assisted_pullup": ("Assisted Pull-Up", overhead, rack, "cable"),
    "db_row": ("Single-Arm DB Row", hinge, row, ""),
    "farmer": ("Farmer Carry", stand, walk, "weights"),
    "pallof": ("Pallof Press", pallof_start, pallof_end, "cable"),
    "glute_bridge": ("Glute Bridge", lying, bridge, "mat"),
    "hip_thrust": ("Hip Thrust", bench_low, bridge, "bench"),
    "step_up": ("Step-Up", step, stand, "step"),
    "split_squat": ("Split Squat", stand, split, ""),
    "ohp": ("Dumbbell Overhead Press", rack, overhead, ""),
    "leg_press": ("Leg Press", squat, seated, ""),
}

def draw(pose, x, prop):
    head, torso, arms, legs = pose
    out = [f'<g transform="translate({x},8)">']
    if prop == "bench":
        out.append('<path d="M25 148H137M38 148V180M125 148V180" stroke="#64748b" stroke-width="6"/>')
    if prop == "step":
        out.append('<path d="M95 180V151H145V180" fill="none" stroke="#64748b" stroke-width="5"/>')
    if prop == "cable":
        out.append('<path d="M173 14V178M173 65H155" fill="none" stroke="#64748b" stroke-width="4"/>')
    out.append(f'<circle cx="{head[0]}" cy="{head[1]}" r="12" fill="none" stroke="#e6edf3" stroke-width="6"/>')
    for line in [torso] + arms + legs:
        out.append(f'<polyline points="{line}" fill="none" stroke="#58a6ff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>')
    if prop == "weights":
        for arm in arms:
            px, py = map(int, arm.split()[-1].split(','))
            out.append(f'<rect x="{px-9}" y="{py-4}" width="18" height="12" rx="3" fill="#f0883e"/>')
    out.append('</g>')
    return ''.join(out)

for key, (name, first, second, prop) in items.items():
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 440 245" role="img" aria-label="{escape(name)} position reference">
<title>{escape(name)} — simplified start and finish reference</title>
<rect width="440" height="245" rx="12" fill="#0d1117"/>
<path d="M15 190H425" stroke="#30363d" stroke-width="2"/>
{draw(first, 16, prop)}{draw(second, 238, prop)}
<path d="M204 96H229m-8-8 8 8-8 8" fill="none" stroke="#3fb950" stroke-width="3"/>
<g fill="#9ba7b5" font-family="sans-serif" font-size="13"><text x="70" y="217">Start</text><text x="290" y="217">Finish / alternate</text><text x="220" y="239" text-anchor="middle" font-size="11">Move slowly · Use a comfortable range · Read the form cues</text></g></svg>'''
    (ROOT / f'{key}.svg').write_text(svg)
print(f'Generated {len(items)} original offline position references.')
