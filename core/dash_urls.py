from django.urls import path

from . import dashboard as d

app_name = "dash"

urlpatterns = [
    path("", d.home, name="home"),
    path("login/", d.LoginView.as_view(), name="login"),
    path("logout/", d.logout_view, name="logout"),
    path("available/", d.toggle_available, name="toggle_available"),
    path("inbox/", d.inbox, name="inbox"),
    path("inbox/<int:pk>/", d.message_detail, name="message"),
    path("inbox/<int:pk>/toggle/", d.message_toggle, name="message_toggle"),
    path("inbox/<int:pk>/delete/", d.message_delete, name="message_delete"),
    path("testimonials/", d.testimonials, name="testimonials"),
    path("testimonials/<int:pk>/toggle/", d.testimonial_toggle, name="testimonial_toggle"),
    path("testimonials/<int:pk>/delete/", d.testimonial_delete, name="testimonial_delete"),
    path("testimonials/link/<int:pk>/delete/", d.invite_delete, name="invite_delete"),
    path("settings/", d.settings_view, name="settings"),
    path("content/<slug:slug>/", d.content_list, name="content"),
    path("content/<slug:slug>/new/", d.content_edit, name="content_new"),
    path("content/<slug:slug>/<int:pk>/", d.content_edit, name="content_edit"),
    path("content/<slug:slug>/<int:pk>/delete/", d.content_delete, name="content_delete"),
]
