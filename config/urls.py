from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.contrib.sitemaps import Sitemap
from django.contrib.sitemaps.views import sitemap
from django.urls import include, path, reverse

from core import views


class ProjectSitemap(Sitemap):
    changefreq = "monthly"

    def items(self):
        from core.models import Project
        return Project.objects.all()


class StaticSitemap(Sitemap):
    changefreq = "monthly"

    def items(self):
        return ["home", "projects", "services", "about", "faq", "contact", "privacy"]

    def location(self, item):
        return reverse(item)


admin.site.site_header = "Ryan The Dev — Admin"
admin.site.site_title = "Ryan The Dev"
admin.site.index_title = "Manage your portfolio"

urlpatterns = [
    path("", views.home, name="home"),
    path("work/", views.projects, name="projects"),
    path("work/<slug:slug>/", views.project_detail, name="project"),
    path("services/", views.services, name="services"),
    path("about/", views.about, name="about"),
    path("faq/", views.faq, name="faq"),
    path("contact/", views.contact, name="contact"),
    path("privacy/", views.privacy, name="privacy"),
    path("t/<uuid:token>/", views.testimonial, name="testimonial"),
    path("i18n/", include("django.conf.urls.i18n")),
    path("robots.txt", views.robots),
    path("sitemap.xml", sitemap, {"sitemaps": {"pages": StaticSitemap, "projects": ProjectSitemap}}),
    path(f"{settings.DASHBOARD_PATH}/django/", admin.site.urls),
    path(f"{settings.DASHBOARD_PATH}/", include("core.dash_urls")),
] + static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)

handler404 = "core.views.not_found"
