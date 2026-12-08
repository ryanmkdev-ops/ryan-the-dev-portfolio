from django.contrib import admin
from django.db.models import Sum
from django.urls import reverse
from django.utils.html import format_html

from .models import (
    FAQ, DailyVisit, Message, ProcessStep, Project, Service, SiteSettings, Skill, Stat,
    Testimonial, TestimonialInvite,
)


@admin.register(SiteSettings)
class SiteSettingsAdmin(admin.ModelAdmin):
    fieldsets = [
        ("Availability", {"fields": ["available"]}),
        ("Hero", {"fields": ["hero_title_en", "hero_title_fr", "hero_sub_en", "hero_sub_fr", "portrait"]}),
        ("About page", {"fields": ["about_en", "about_fr", "value_en", "value_fr"]}),
        ("Contact & socials", {"fields": ["email", "whatsapp", "github", "instagram", "tiktok", "linkedin"]}),
    ]

    def has_add_permission(self, request):
        return not SiteSettings.objects.exists()

    def has_delete_permission(self, request, obj=None):
        return False


class Ordered(admin.ModelAdmin):
    list_editable = ["order"]


@admin.register(Project)
class ProjectAdmin(Ordered):
    list_display = ["title", "kind_en", "country", "status", "featured", "order"]
    list_editable = ["status", "featured", "order"]


@admin.register(Service)
class ServiceAdmin(Ordered):
    list_display = ["title_en", "title_fr", "icon", "order"]


@admin.register(ProcessStep)
class ProcessStepAdmin(Ordered):
    list_display = ["title_en", "title_fr", "order"]


@admin.register(Stat)
class StatAdmin(Ordered):
    list_display = ["value", "label_en", "label_fr", "order"]


@admin.register(FAQ)
class FAQAdmin(Ordered):
    list_display = ["question_en", "order"]


@admin.register(Skill)
class SkillAdmin(Ordered):
    list_display = ["name", "group", "order"]
    list_filter = ["group"]


@admin.register(Message)
class MessageAdmin(admin.ModelAdmin):
    list_display = ["name", "kind", "email", "phone", "subject", "created", "handled"]
    list_filter = ["kind", "handled", "language"]
    list_editable = ["handled"]
    search_fields = ["name", "email", "subject", "body"]
    readonly_fields = ["kind", "name", "email", "phone", "subject", "body", "preferred_time", "language", "created"]

    def has_add_permission(self, request):
        return False


@admin.register(TestimonialInvite)
class TestimonialInviteAdmin(admin.ModelAdmin):
    list_display = ["client_label", "share_link", "used", "created"]
    readonly_fields = ["share_link", "used"]
    fields = ["client_label", "share_link", "used"]

    @admin.display(description="Link to send the client")
    def share_link(self, obj):
        if not obj.pk:
            return "Save first — the link appears here."
        url = self._request.build_absolute_uri(reverse("testimonial", args=[obj.token]))
        return format_html('<input readonly value="{}" style="width:28rem" onclick="this.select()">', url)

    def get_queryset(self, request):
        self._request = request
        return super().get_queryset(request)

    def get_form(self, request, obj=None, **kwargs):
        self._request = request
        return super().get_form(request, obj, **kwargs)


@admin.register(Testimonial)
class TestimonialAdmin(admin.ModelAdmin):
    list_display = ["name", "role", "rating", "approved", "created"]
    list_editable = ["approved"]
    list_filter = ["approved"]


@admin.register(DailyVisit)
class DailyVisitAdmin(admin.ModelAdmin):
    list_display = ["date", "visitors", "page_views"]
    date_hierarchy = "date"

    def changelist_view(self, request, extra_context=None):
        totals = DailyVisit.objects.aggregate(v=Sum("visitors"), p=Sum("page_views"))
        extra_context = extra_context or {}
        extra_context["title"] = f"Visitors — total {totals['v'] or 0} visitors, {totals['p'] or 0} page views"
        return super().changelist_view(request, extra_context)

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False
