from django.db import migrations
from django.utils.text import slugify


def fill(apps, schema_editor):
    Project = apps.get_model("core", "Project")
    used = set(Project.objects.exclude(slug="").values_list("slug", flat=True))
    for p in Project.objects.filter(slug=""):
        base = slugify(p.title)[:70] or f"project-{p.pk}"
        slug, n = base, 2
        while slug in used:
            slug, n = f"{base}-{n}", n + 1
        used.add(slug)
        p.slug = slug
        p.save(update_fields=["slug"])


class Migration(migrations.Migration):
    dependencies = [("core", "0003_project_client_en_project_client_fr_project_flow_en_and_more")]
    operations = [migrations.RunPython(fill, migrations.RunPython.noop)]
