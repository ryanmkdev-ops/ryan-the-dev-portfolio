"""The bakery first, the church project lower down, and new default texts.
Texts are only replaced where they still hold the old built-in wording, so nothing written in the dashboard is lost."""
from django.db import migrations

OLD_TITLE = ("Ticketing, booking and Mobile Money for Zambia and the DRC", "Billetterie, réservation et Mobile Money en Zambie et en RDC")
NEW_TITLE = ("I build software for the work you still do by hand.", "Je crée les logiciels qui remplacent ce que vous faites encore à la main.")
ABOUT = (
    "I'm Ryan. I build websites, web apps and mobile apps for businesses that don't have a developer in the building.\n\n"
    "I work in French and in English. You talk to one person, in the language you prefer, and both versions of your site say the same thing.",
    "Je suis Ryan. Je crée des sites, des applications web et des applications mobiles pour les entreprises qui n'ont pas de développeur sur place.\n\n"
    "Je travaille en français et en anglais. Vous parlez à une seule personne, dans la langue que vous préférez, et les deux versions de votre site disent la même chose.",
)

def forward(apps, schema_editor):
    Project, Site = apps.get_model("core", "Project"), apps.get_model("core", "SiteSettings")
    for slug, order in (("cake-catalogue-and-dashboard", 1), ("church-ticketing-system", 2), ("cake-shop-with-mobile-money", 3)):
        Project.objects.filter(slug=slug).update(order=order, featured=False)
    site = Site.objects.filter(pk=1).first()
    if site:
        if site.hero_title_en == OLD_TITLE[0]:
            site.hero_title_en = NEW_TITLE[0]
        if site.hero_title_fr == OLD_TITLE[1]:
            site.hero_title_fr = NEW_TITLE[1]
        if site.about_en.startswith("I have built things on computers since I was a kid"):
            site.about_en, site.about_fr = ABOUT
        site.save()
    # these go without saying for a developer, or are already on the Services page
    apps.get_model("core", "Skill").objects.filter(name__in=("HTML", "CSS", "Git", "Linux", "Mobile Money", "Visa payments")).delete()


class Migration(migrations.Migration):
    dependencies = [("core", "0004_fill_project_slugs")]
    operations = [migrations.RunPython(forward, migrations.RunPython.noop)]
