"""Print the dashboard's secret address on this server."""
from django.conf import settings
from django.core.management.base import BaseCommand


class Command(BaseCommand):
    def handle(self, *args, **opts):
        self.stdout.write(f"Dashboard: /{settings.DASHBOARD_PATH}/   (login: /{settings.DASHBOARD_PATH}/login/)")
        self.stdout.write(f"Django admin backup: /{settings.DASHBOARD_PATH}/django/")
