"""Shrink uploaded images for phones and slow mobile data. Safe to run again: an image already
small enough is left alone. Run after uploading big photos or screenshots in the dashboard."""
import io
from pathlib import Path

from django.core.files.base import ContentFile
from django.core.management.base import BaseCommand
from PIL import Image

from core.models import Project, ProjectFeature, SiteSettings

# (model, field, max width, max height, quality)
RULES = [
    (SiteSettings, "portrait", 700, 940, 76),
    (Project, "image", 1100, 4000, 76),
    (Project, "screenshot_long", 900, 2400, 70),
    (ProjectFeature, "image", 1000, 2000, 76),
]


def shrink(fieldfile, max_w, max_h, quality):
    fieldfile.open("rb")
    data = fieldfile.read()
    fieldfile.close()
    im = Image.open(io.BytesIO(data))
    w, h = im.size
    scale = min(1, max_w / w)
    new = im if scale == 1 else im.resize((round(w * scale), round(h * scale)), Image.LANCZOS)
    if new.height > max_h:                       # a very long screenshot keeps its top part
        new = new.crop((0, 0, new.width, max_h))
    keep_alpha = new.mode in ("RGBA", "LA") or (new.mode == "P" and "transparency" in new.info)
    new = new.convert("RGBA" if keep_alpha else "RGB")
    out = io.BytesIO()
    new.save(out, "WEBP", quality=quality, method=6)
    return out.getvalue(), len(data), (w, h), new.size


class Command(BaseCommand):
    help = "Resize and recompress uploaded images (portrait, project screenshots) for mobile."

    def handle(self, *args, **opts):
        saved = 0
        for model, field, mw, mh, q in RULES:
            for obj in model.objects.all():
                f = getattr(obj, field)
                if not f:
                    continue
                try:
                    blob, before, old, new = shrink(f, mw, mh, q)
                except Exception as e:  # a missing or broken file must not stop the rest
                    self.stdout.write(f"skip {f.name}: {e}")
                    continue
                if len(blob) >= before * 0.92 and old == new:
                    continue
                name = Path(f.name).stem + ".webp"
                f.save(name, ContentFile(blob), save=False)
                obj.save(update_fields=[field])
                saved += before - len(blob)
                self.stdout.write(f"{f.name}: {before // 1024}K -> {len(blob) // 1024}K  {old[0]}x{old[1]} -> {new[0]}x{new[1]}")
        self.stdout.write(self.style.SUCCESS(f"Saved {saved // 1024} KB."))
