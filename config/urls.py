from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.contrib.sitemaps import Sitemap
from django.contrib.sitemaps.views import sitemap
from django.urls import include, path, reverse
from django.views.generic import RedirectView

from core import views


class StaticSitemap(Sitemap):
    changefreq = "monthly"

    def items(self):
        return ["home", "privacy"]

    def location(self, item):
        return reverse(item)


admin.site.site_header = "Ryan The Dev — Admin"
admin.site.site_title = "Ryan The Dev"
admin.site.index_title = "Manage your portfolio"

urlpatterns = [
    path("", views.home, name="home"),
    path("work/", views.to_section("work"), name="projects"),
    path("services/", views.to_section("services"), name="services"),
    path("about/", views.to_section("about"), name="about"),
    path("faq/", views.to_section("faq"), name="faq"),
    path("contact/", views.contact, name="contact"),
    path("privacy/", views.privacy, name="privacy"),
    path("t/<uuid:token>/", views.testimonial, name="testimonial"),
    path("i18n/", include("django.conf.urls.i18n")),
    path("robots.txt", views.robots),
    path("sitemap.xml", sitemap, {"sitemaps": {"pages": StaticSitemap}}),
    path("dashboard/", include("core.dash_urls")),
    path("django-admin/", admin.site.urls),
    path("admin/", RedirectView.as_view(url="/dashboard/", permanent=False)),
] + static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)

handler404 = "core.views.not_found"
