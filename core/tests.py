from django.contrib.auth.models import User
from django.test import SimpleTestCase, TestCase
from django.urls import reverse

from .dashboard import CONTENT, GROUPS, SETTINGS_FIELDS, _scale, _waiting
from .models import DailyVisit, Message, Project, Testimonial, TestimonialInvite


class DashboardWords(SimpleTestCase):
    def test_headline(self):
        self.assertEqual(_waiting(0, 0), "Nobody is waiting for you.")
        self.assertEqual(_waiting(1, 0), "1 message is waiting for you.")
        self.assertEqual(_waiting(0, 2), "2 testimonials are waiting for you.")
        self.assertEqual(_waiting(3, 1), "3 messages and 1 testimonial are waiting for you.")

    def test_scale_has_room_for_the_highest_day(self):
        for peak in (0, 1, 4, 5, 9, 14, 21, 99, 100, 101, 2500, 987654):
            top, marks = _scale(peak)
            self.assertGreaterEqual(top, max(peak, 1))
            self.assertEqual((marks[0], marks[-1]), (0, top))
            self.assertLessEqual(len(marks), 5)
        self.assertEqual(_scale(14), (15, [0, 5, 10, 15]))

    def test_form_parts_only_name_real_fields(self):
        for slug, parts in GROUPS.items():
            names = [n for _, fields in parts for n in fields]
            self.assertCountEqual(names, SETTINGS_FIELDS if slug == "settings" else CONTENT[slug][3])


class DashboardPages(TestCase):
    def setUp(self):
        self.client.force_login(User.objects.create_user("staff", password="x", is_staff=True))
        self.msg = Message.objects.create(name="Ada <b>", email="ada@example.com", phone="+260 1", subject="A & B", body="Hello")
        self.project = Project.objects.create(title="Shop", kind_en="Site", kind_fr="Site", summary_en="a", summary_fr="b", tags="x", status="soon")
        Testimonial.objects.create(name="Bo", quote="Good", rating=4)
        TestimonialInvite.objects.create(client_label="Bo")

    def test_every_page_opens(self):
        urls = [reverse(f"dash:{n}") for n in ("home", "inbox", "testimonials", "settings")] + [reverse("dash:message", args=[self.msg.pk])]
        urls += [reverse(f"dash:{n}", args=[slug]) for slug in CONTENT for n in ("content", "content_new")]
        urls += [reverse("dash:content_edit", args=["projects", self.project.pk]), reverse("dash:inbox") + "?show=done&kind=call"]
        for url in urls:
            with self.subTest(url=url):
                self.assertEqual(self.client.get(url).status_code, 200)

    def test_overview_without_and_with_visits(self):
        page = self.client.get(reverse("dash:home"))
        self.assertEqual(len(page.context["days"]), 30)
        DailyVisit.objects.create(visitors=14, page_views=30)
        page = self.client.get(reverse("dash:home"))
        self.assertContains(page, 'data-visitors="14"')
        self.assertContains(page, "14 more than the week before")

    def test_lists_use_words(self):
        page = self.client.get(reverse("dash:content", args=["projects"]))
        self.assertContains(page, "Coming soon")
        self.assertContains(self.client.get(reverse("dash:inbox")), "Ada &lt;b&gt;")

    def test_visitors_are_sent_to_the_login(self):
        self.client.logout()
        self.assertRedirects(self.client.get(reverse("dash:home")), f"{reverse('dash:login')}?next={reverse('dash:home')}")
        self.assertContains(self.client.get(reverse("dash:login")), "Welcome back, Ryan.")
