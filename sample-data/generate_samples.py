"""Make the 4 SYNTHETIC sample documents used in the demo and tests.

Everything here is fictional: no real patient, clinic, doctor or NRIC.
Run from the repo root:  python sample-data/generate_samples.py   (needs Pillow)
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parent
PATIENT = "TAN AH MUI (synthetic)   Age: 81   F"
FONT_PATHS = ["C:/Windows/Fonts/arial.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
              "/System/Library/Fonts/Supplemental/Arial.ttf"]


def font(size: int, bold: bool = False):
    paths = (["C:/Windows/Fonts/arialbd.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"] if bold else []) + FONT_PATHS
    for p in paths:
        if Path(p).exists():
            return ImageFont.truetype(p, size)
    return ImageFont.load_default(size=size)


def page(lines, size=(1240, 1754), bg="white"):
    img = Image.new("RGB", size, bg)
    d = ImageDraw.Draw(img)
    y = 70
    for text, style in lines:
        if style == "gap":
            y += 30
            continue
        f = {"h1": font(46, True), "h2": font(32, True), "b": font(28, True), "small": font(22)}.get(style, font(28))
        d.text((80, y), text, fill="black", font=f)
        y += int(f.size * 1.55)
    # Watermark so nobody mistakes it for a real record
    mark = Image.new("RGBA", size, (0, 0, 0, 0))
    md = ImageDraw.Draw(mark)
    text, f = "SYNTHETIC SAMPLE - NOT A REAL PATIENT", font(int(size[0] / 22), True)
    left, top, right, bottom = md.textbbox((0, 0), text, font=f)
    md.text(((size[0] - (right - left)) // 2, (size[1] - (bottom - top)) // 2), text, fill=(220, 0, 0, 60), font=f)
    img = Image.alpha_composite(img.convert("RGBA"), mark.rotate(25, center=(size[0] // 2, size[1] // 2)))
    return img.convert("RGB")


prescription = page([
    ("FICTIONAL POLYCLINIC (demo)", "h1"),
    ("Outpatient Prescription", "h2"),
    ("gap", "gap"),
    (f"Patient: {PATIENT}", "b"),
    ("Date: 02 Nov 2026          Doctor: Dr A. Example (fictional)", ""),
    ("Drug allergy: PENICILLIN", "b"),
    ("gap", "gap"),
    ("1. Amlodipine 5mg      1 tab   OM   after food      x 3 months", ""),
    ("2. Metformin 500mg     1 tab   BD   with meals      x 3 months", ""),
    ("3. Atorvastatin 20mg   1 tab   ON                   x 3 months", ""),
    ("4. Aspirin 100mg       1 tab   OM   after food      x 3 months", ""),
    ("gap", "gap"),
    ("Diagnosis: Hypertension; Type 2 diabetes mellitus; Hyperlipidaemia", ""),
    ("Next review: 3 months", ""),
    ("gap", "gap"),
    ("OM = every morning   BD = twice a day   ON = every night", "small"),
])
prescription.save(OUT / "prescription.png")

memo = page([
    ("FICTIONAL POLYCLINIC (demo)", "h1"),
    ("Doctor's Memo - Medication Change", "h2"),
    ("gap", "gap"),
    (f"Patient: {PATIENT}", "b"),
    ("Date: 07 Dec 2026", ""),
    ("gap", "gap"),
    ("HbA1c 8.1% - diabetes control not at target.", ""),
    ("gap", "gap"),
    ("1. INCREASE Metformin to 850mg 1 tab BD with meals", "b"),
    ("2. STOP Aspirin 100mg", "b"),
    ("3. Continue Amlodipine 5mg 1 tab OM", ""),
    ("4. Continue Atorvastatin 20mg 1 tab ON", ""),
    ("gap", "gap"),
    ("Inform clinic if persistent stomach upset.", ""),
    ("HbA1c blood test 1 week before next review.", ""),
    ("Next review: 4 weeks, 10:00am", "b"),
], size=(1240, 1500), bg="#fffdf5")
memo.save(OUT / "followup-memo.png")

label = page([
    ("FICTIONAL PHARMACY (demo)", "h2"),
    ("gap", "gap"),
    ("METFORMIN 850MG TABLET", "h1"),
    ("Take 1 tablet twice a day with meals", "b"),
    ("gap", "gap"),
    (PATIENT, ""),
    ("Qty: 56 tabs     Dispensed: 07 Dec 2026", ""),
    ("May cause stomach upset. Take with food.", "small"),
], size=(1240, 700), bg="#f0f7ff")
label.save(OUT / "medicine-label.png")

discharge_1 = page([
    ("FICTIONAL GENERAL HOSPITAL (demo)", "h1"),
    ("Discharge Summary", "h2"),
    ("gap", "gap"),
    (f"Patient: {PATIENT}", "b"),
    ("Admitted: 20 Oct 2026    Discharged: 24 Oct 2026", ""),
    ("Reason for admission: Fall at home with dizziness. No fracture.", ""),
    ("gap", "gap"),
    ("Diagnoses:", "b"),
    ("- Postural dizziness", ""),
    ("- Hypertension", ""),
    ("- Type 2 diabetes mellitus", ""),
    ("Drug allergy: Penicillin (rash)", "b"),
    ("gap", "gap"),
    ("Medicines on discharge:", "b"),
    ("Amlodipine 5mg 1 tab OM after food", ""),
    ("Metformin 500mg 1 tab BD with meals", ""),
    ("Atorvastatin 20mg 1 tab ON", ""),
    ("Aspirin 100mg 1 tab OM after food", ""),
])
discharge_2 = page([
    ("Advice to patient and family", "h2"),
    ("gap", "gap"),
    ("- Get up slowly from bed or chair.", ""),
    ("- Avoid grapefruit juice.", ""),
    ("- Use the shower chair. Keep the floor dry.", ""),
    ("- Return to the Emergency Department if chest pain,", ""),
    ("  fainting or another fall.", ""),
    ("gap", "gap"),
    ("Follow-up: Polyclinic in 2 weeks.", "b"),
])
discharge_1.save(OUT / "discharge-summary.pdf", save_all=True, append_images=[discharge_2], resolution=150)
print("Wrote:", ", ".join(p.name for p in sorted(OUT.glob("*.p*g")) + sorted(OUT.glob("*.pdf"))))
