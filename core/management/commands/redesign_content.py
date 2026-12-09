"""One-off: bring existing content in line with the redesign copy. Safe to run twice."""
from django.core.management.base import BaseCommand

from core.models import FAQ, ProcessStep, Project, Service, SiteSettings

PROJECTS = {
    ("Church Ticketing", "Church ticketing system"): (
        "Booking for a church evening in Likasi: PDF tickets with a QR code, and a phone scanner at the door that refuses a ticket used twice.",
        "Réservation pour une soirée d’église à Likasi : billets PDF avec QR code, et un scanner sur téléphone qui refuse un billet déjà utilisé."),
    ("Milady Made By Star", "Cake catalogue and dashboard"): (
        "A cake catalogue with search and one-tap WhatsApp orders, and a dashboard where the owner adds cakes and answers enquiries.",
        "Un catalogue de gâteaux avec recherche et commande en un clic sur WhatsApp, et un tableau de bord pour ajouter les gâteaux."),
    ("Cake Shop E-commerce", "Cake shop with Mobile Money"): (
        "An online cake shop for Kinshasa with a cart, delivery zones and Mobile Money payments.",
        "Une boutique de gâteaux en ligne pour Kinshasa avec panier, zones de livraison et paiement Mobile Money."),
}
FAQS = {
    "How long does it take?": ("How long does a project take?", "Combien de temps prend un projet ?"),
    "How do I pay?": ("How do I pay for a project?", "Comment payer un projet ?"),
    "Can I update the content myself?": ("Can I edit the website myself?", "Puis-je modifier le site moi-même ?"),
    "What happens after delivery?": ("What support comes after delivery?", "Quel suivi après la livraison ?"),
    "Will it work on phones?": ("Will the website work on phones?", "Le site marchera-t-il sur téléphone ?"),
}


class Command(BaseCommand):
    def handle(self, *args, **opts):
        for (old, new), (en, fr) in PROJECTS.items():
            for p in Project.objects.filter(title__in=[old, new]):
                p.title, p.summary_en, p.summary_fr = new, en, fr
                p.save()
        for old, (en, fr) in FAQS.items():
            FAQ.objects.filter(question_en=old).update(question_en=en, question_fr=fr)
        Service.objects.get_or_create(title_en="And more", defaults=dict(
            icon="more", title_fr="Et plus encore", order=5,
            text_en="Got something else in mind? If it runs on the web or a phone, let's talk.",
            text_fr="Vous avez autre chose en tête ? Si ça tourne sur le web ou un téléphone, parlons-en."))
        ProcessStep.objects.filter(title_en="Build").update(
            text_en="You see the work in progress every week, on a test link.",
            text_fr="Vous voyez le travail avancer chaque semaine, sur un lien de test.")
        s = SiteSettings.load()
        s.about_en = s.about_en.replace(
            "I've been hooked on technology since I was a kid. Not just using it, but wanting to build "
            "my own systems that thousands of people would rely on every day.",
            "I have built things on computers since I was a kid, and I want to make systems that thousands of people use every day.")
        s.about_fr = s.about_fr.replace(
            "La technologie me passionne depuis l'enfance. Pas seulement pour l'utiliser : je voulais "
            "construire mes propres systèmes, utilisés chaque jour par des milliers de personnes.",
            "Je construis des choses sur ordinateur depuis l'enfance, et je veux créer des systèmes que des milliers de personnes utilisent chaque jour.")
        s.value_en = "You see the work in progress every week, on a test link."
        s.value_fr = "Vous voyez le travail avancer chaque semaine, sur un lien de test."
        s.save()
        self.stdout.write(self.style.SUCCESS("Content updated for the redesign."))
