"""Set the specialised hero headline (run once on each server). Safe to run twice."""
from django.core.management.base import BaseCommand

from core.models import SiteSettings

OLD_EN = "You bring the idea. I ship the product."
NEW_EN = "Ticketing, booking and Mobile Money for Zambia and the DRC"
NEW_FR = "Billetterie, réservation et Mobile Money en Zambie et en RDC"


class Command(BaseCommand):
    def handle(self, *args, **opts):
        s = SiteSettings.load()
        if s.hero_title_en in (OLD_EN, "", NEW_EN):
            s.hero_title_en, s.hero_title_fr = NEW_EN, NEW_FR
            s.save()
            self.stdout.write(self.style.SUCCESS("Hero headline updated."))
        else:
            self.stdout.write("Hero headline was edited in the dashboard; left as it is.")
